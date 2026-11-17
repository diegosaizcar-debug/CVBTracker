import {
  GetCompetitionResponse,
  type CompetitionGroup,
  type CompetitionResponse,
  type Match,
  type Standing,
} from "@workspace/api-zod";
import { Router, type IRouter } from "express";
import { load } from "cheerio";
import { logger } from "../lib/logger";

const SOURCE_URL =
  "https://fvbcv.com/competiciones/rendimiento-cadete-masculino-zonal-2026-2027/";
const CACHE_DURATION_MS = 60 * 60 * 1000;

let cachedCompetition: CompetitionResponse | null = null;
let lastFetchedAt = 0;
let refreshInFlight: Promise<CompetitionResponse> | null = null;

const router: IRouter = Router();

function normalizeTeamName(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, " ")
    .trim();
}

function imageUrl(source: string | undefined): string | null {
  if (!source) return null;
  try {
    return new URL(source, SOURCE_URL).toString();
  } catch {
    return null;
  }
}

function integerCell(
  cells: { eq: (index: number) => { text: () => string } },
  index: number,
): number {
  const value = Number.parseInt(cells.eq(index).text().trim(), 10);
  return Number.isFinite(value) ? value : 0;
}

function parseCompetition(html: string): CompetitionResponse {
  const $ = load(html);
  const groups: CompetitionGroup[] = [];
  const groupByTeam = new Map<string, string>();

  $(".estadisticastablas").each((_, table) => {
    const $table = $(table);
    const heading = $table
      .closest(".bloque-jornada")
      .children("h5")
      .first()
      .text()
      .replace(/\s+/g, " ")
      .trim();
    const groupId = heading.match(/GRUPO\s+(\d+)/i)?.[1];
    if (!groupId) return;

    const standings: Standing[] = [];
    $table.find("tr").each((__, row) => {
      const $row = $(row);
      const team = $row.find("td .equipo").first().text().replace(/\s+/g, " ").trim();
      if (!team) return;

      const cells = $row.find("td");
      const standing: Standing = {
        position: integerCell(cells, 0),
        team,
        logo: imageUrl(cells.eq(2).find("img").attr("src")),
        played: integerCell(cells, 4),
        wins3: integerCell(cells, 5),
        wins2: integerCell(cells, 6),
        losses1: integerCell(cells, 7),
        losses0: integerCell(cells, 8),
        noShows: integerCell(cells, 9),
        setsFor: integerCell(cells, 10),
        setsAgainst: integerCell(cells, 11),
        pointsFor: integerCell(cells, 12),
        pointsAgainst: integerCell(cells, 13),
        points: integerCell(cells, 14),
      };
      standings.push(standing);
      groupByTeam.set(normalizeTeamName(team), groupId);
    });

    groups.push({
      id: groupId,
      name: `Grupo ${groupId}`,
      standings: standings.sort((a, b) => a.position - b.position),
      matches: [],
    });
  });

  if (groups.length !== 3 || groups.some((group) => group.standings.length === 0)) {
    throw new Error("La página de la federación no contiene las tres clasificaciones esperadas.");
  }

  let matchTableIndex = 0;
  $("table.partidos.tabla").each((_, table) => {
    const $table = $(table);
    const matchRows = $table.find("tr").has("td.fecha");
    if (matchRows.length === 0) return;

    const section = $table.closest(".bloque-jornada");
    const roundHeading = section.children("h5").last().text();
    const round = Number.parseInt(roundHeading.match(/JOR\.\s*(\d+)/i)?.[1] ?? "", 10);
    const fallbackGroupId = String(Math.floor(matchTableIndex / 2) + 1);
    matchTableIndex += 1;

    matchRows.each((__, row) => {
      const $row = $(row);
      const teamNames = $row.find("td .equipo");
      const homeTeam = teamNames.eq(0).text().replace(/\s+/g, " ").trim();
      const awayTeam = teamNames.eq(1).text().replace(/\s+/g, " ").trim();
      if (!homeTeam || !awayTeam) return;

      const groupId =
        groupByTeam.get(normalizeTeamName(homeTeam)) ??
        groupByTeam.get(normalizeTeamName(awayTeam)) ??
        fallbackGroupId;
      const group = groups.find((candidate) => candidate.id === groupId);
      if (!group) return;

      const dateContent =
        $row.find("td.fecha .ampliar.fechahora").attr("data-content") ??
        $row.find("td.fecha .fechaa").text().replace(/<br\s*\/?>/gi, " ");
      const dateMatch = dateContent.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
      const time = dateContent.match(/(\d{1,2}:\d{2})/)?.[1] ?? null;
      const date = dateMatch
        ? new Date(
            Date.UTC(
              Number(dateMatch[3]),
              Number(dateMatch[2]) - 1,
              Number(dateMatch[1]),
              12,
            ),
          )
        : null;

      const rawText = $row.text().replace(/\s+/g, " ").trim();
      const rawScore = $row.find("td.score").text().replace(/\s+/g, " ").trim();
      const score = rawScore && !/^[-–]$/.test(rawScore) ? rawScore : null;
      const isPostponed = /\bAPLAZAD[OA]\b/i.test(rawText);
      const isSuspended = /\bSUSPENDID[OA]\b/i.test(rawText);
      const isBye =
        normalizeTeamName(homeTeam) === "DESCANSA" ||
        normalizeTeamName(awayTeam) === "DESCANSA";
      const isFinished = score !== null && /^\d+\s*[-–]\s*\d+/.test(score);
      const status: Match["status"] = isPostponed
        ? "postponed"
        : isSuspended
          ? "suspended"
          : isBye
            ? "bye"
            : isFinished
              ? "finished"
              : date
                ? "scheduled"
                : "unknown";
      const statusLabel =
        status === "postponed"
          ? "Aplazado"
          : status === "suspended"
            ? "Suspendido"
            : status === "bye"
              ? "Descansa"
              : status === "finished"
                ? "Finalizado"
                : status === "scheduled"
                  ? "Programado"
                  : "Sin fecha";
      const normalizedHome = normalizeTeamName(homeTeam);
      const normalizedAway = normalizeTeamName(awayTeam);
      const id = `${groupId}-${Number.isFinite(round) ? round : "x"}-${normalizedHome}-${normalizedAway}`;
      const venueContent = $row.find("td.campo .ampliar").attr("data-content") ?? "";
      const venue = venueContent.replace(/^\s*Campo:\s*/i, "").trim() || null;

      group.matches.push({
        id,
        round: Number.isFinite(round) ? round : null,
        date,
        time,
        homeTeam,
        homeLogo: imageUrl($row.find("td").eq(2).find("img").attr("src")),
        awayTeam,
        awayLogo: imageUrl($row.find("td").eq(4).find("img").attr("src")),
        score,
        venue,
        status,
        statusLabel,
        changeNotice: null,
      });
    });
  });

  return GetCompetitionResponse.parse({
    competition: "Rendimiento Cadete Masculino Zonal 2026–2027",
    sourceUrl: SOURCE_URL,
    updatedAt: new Date(),
    stale: false,
    groups: groups.sort((a, b) => Number(a.id) - Number(b.id)),
  });
}

function addChangeNotices(
  next: CompetitionResponse,
  previous: CompetitionResponse | null,
): CompetitionResponse {
  if (!previous) return next;

  const previousMatches = new Map<string, Match>();
  for (const group of previous.groups) {
    for (const match of group.matches) previousMatches.set(match.id, match);
  }

  return {
    ...next,
    groups: next.groups.map((group) => ({
      ...group,
      matches: group.matches.map((match) => {
        const oldMatch = previousMatches.get(match.id);
        if (!oldMatch) return match;

        let changeNotice: string | null = null;
        if (
          oldMatch.date?.toISOString().slice(0, 10) !==
            match.date?.toISOString().slice(0, 10) ||
          oldMatch.time !== match.time
        ) {
          changeNotice = "Horario actualizado";
        } else if (oldMatch.status !== match.status && match.status === "postponed") {
          changeNotice = "Aplazamiento detectado";
        } else if (oldMatch.status !== match.status && match.status === "suspended") {
          changeNotice = "Suspensión detectada";
        } else if (oldMatch.score !== match.score && match.score) {
          changeNotice = "Resultado actualizado";
        }

        return { ...match, changeNotice };
      }),
    })),
  };
}

async function getCompetition(forceRefresh = false): Promise<CompetitionResponse> {
  if (
    !forceRefresh &&
    cachedCompetition &&
    Date.now() - lastFetchedAt < CACHE_DURATION_MS
  ) {
    return cachedCompetition;
  }

  if (refreshInFlight) return refreshInFlight;

  refreshInFlight = (async () => {
    const response = await fetch(SOURCE_URL, {
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; MiLigaCVB/1.0)",
        Accept: "text/html",
      },
      signal: AbortSignal.timeout(20000),
    });
    if (!response.ok) {
      throw new Error(`La página oficial respondió con el estado ${response.status}.`);
    }

    const html = await response.text();
    const parsed = parseCompetition(html);
    const withChanges = addChangeNotices(parsed, cachedCompetition);
    cachedCompetition = withChanges;
    lastFetchedAt = Date.now();
    return withChanges;
  })();

  try {
    return await refreshInFlight;
  } catch (error) {
    logger.warn({ err: error }, "No se pudo actualizar la competición desde FVBCV");
    if (cachedCompetition) return { ...cachedCompetition, stale: true };
    throw error;
  } finally {
    refreshInFlight = null;
  }
}

const hourlyRefresh = setInterval(() => {
  void getCompetition(true).catch((error: unknown) => {
    logger.warn({ err: error }, "Falló la actualización horaria de FVBCV");
  });
}, CACHE_DURATION_MS);
hourlyRefresh.unref?.();

router.get("/competition", async (req, res) => {
  const forceRefresh = req.query.refresh === "true" || req.query.refresh === "1";
  try {
    res.json(await getCompetition(forceRefresh));
  } catch {
    res.status(502).json({
      error: "No se pudieron obtener los datos oficiales. Inténtalo de nuevo más tarde.",
    });
  }
});

export default router;
