import {
  GetCompetitionResponse,
  type CompetitionGroup,
  type CompetitionResponse,
  type Match,
  type Standing,
} from "@workspace/api-zod";
import { Router, type IRouter } from "express";
import { load, type CheerioAPI } from "cheerio";
import { logger } from "../lib/logger";

const SOURCE_URL =
  process.env.FVBCV_COMPETITION_URL ??
  "https://fvbcv.com/competiciones/rendimiento-cadete-masculino-zonal-2026-2027/";
const COMPETITION_NAME =
  process.env.FVBCV_COMPETITION_NAME ??
  "Rendimiento Cadete Masculino Zonal 2026–2027";
const CACHE_DURATION_MS = 60 * 60 * 1000;

let cachedCompetition: CompetitionResponse | null = null;
let lastFetchedAt = 0;
let refreshInFlight: Promise<CompetitionResponse> | null = null;

const router: IRouter = Router();

async function persistCompetition(data: CompetitionResponse): Promise<void> {
  if (!process.env.DATABASE_URL) return;
  try {
    const { syncCurrentCompetition } = await import("@workspace/db/sync-current-season");
    await syncCurrentCompetition(data);
  } catch (error) {
    logger.error({ err: error }, "No se pudieron persistir los datos actuales de FVBCV");
  }
}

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

function parseMatchTables(
  $: CheerioAPI,
  groupByTeam: Map<string, string>,
  defaultGroupId?: string,
): Match[] {
  const matches: Match[] = [];
  let matchTableIndex = 0;

  $("table.partidos.tabla").each((_, table) => {
    const $table = $(table);
    const matchRows = $table.find("tr").has("td.fecha");
    if (matchRows.length === 0) return;

    const section = $table.closest(".bloque-jornada");
    const roundHeading = section.children("h5").last().text();
    const round = Number.parseInt(roundHeading.match(/JOR\.\s*(\d+)/i)?.[1] ?? "", 10);
    const fallbackGroupId =
      defaultGroupId ?? String(Math.floor(matchTableIndex / 2) + 1);
    matchTableIndex += 1;

    matchRows.each((__, row) => {
      const $row = $(row);
      const teamNames = $row.find("td .equipo");
      const homeTeam = teamNames.eq(0).text().replace(/\s+/g, " ").trim();
      const awayTeam = teamNames.eq(1).text().replace(/\s+/g, " ").trim();
      if (!homeTeam || !awayTeam) return;

      const groupId =
        defaultGroupId ??
        groupByTeam.get(normalizeTeamName(homeTeam)) ??
        groupByTeam.get(normalizeTeamName(awayTeam)) ??
        fallbackGroupId;

      const dateContent =
        $row.find("td.fecha .ampliar.fechahora").attr("data-content") ??
        $row.find("td.fecha .fechaa").text().replace(/<br\s*\/?>/gi, " ");
      const dateMatch = dateContent.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
      const time = dateContent.match(/(\d{1,2}:\d{2})/)?.[1] ?? null;
      const date = dateMatch
        ? new Date(Date.UTC(Number(dateMatch[3]), Number(dateMatch[2]) - 1, Number(dateMatch[1]), 12))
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
        status === "postponed" ? "Aplazado"
          : status === "suspended" ? "Suspendido"
            : status === "bye" ? "Descansa"
              : status === "finished" ? "Finalizado"
                : status === "scheduled" ? "Programado" : "Sin fecha";

      matches.push({
        id: `${groupId}-${Number.isFinite(round) ? round : "x"}-${normalizeTeamName(homeTeam)}-${normalizeTeamName(awayTeam)}`,
        round: Number.isFinite(round) ? round : null,
        date,
        time,
        homeTeam,
        homeLogo: imageUrl($row.find("td").eq(2).find("img").attr("src")),
        awayTeam,
        awayLogo: imageUrl($row.find("td").eq(4).find("img").attr("src")),
        score,
        venue: ($row.find("td.campo .ampliar").attr("data-content") ?? "")
          .replace(/^\s*Campo:\s*/i, "").trim() || null,
        status,
        statusLabel,
        changeNotice: null,
      });
    });
  });
  return matches;
}

function parseCompetition(html: string): CompetitionResponse {
  const $ = load(html);
  const groups: CompetitionGroup[] = [];
  const groupByTeam = new Map<string, string>();

  $(".estadisticastablas").each((_, table) => {
    const $table = $(table);
    const heading = $table.closest(".bloque-jornada").children("h5").first().text().replace(/\s+/g, " ").trim();
    const groupId = heading.match(/GRUPO\s+(\d+)/i)?.[1];
    if (!groupId) return;

    const standings: Standing[] = [];
    $table.find("tr").each((__, row) => {
      const $row = $(row);
      const team = $row.find("td .equipo").first().text().replace(/\s+/g, " ").trim();
      if (!team) return;
      const cells = $row.find("td");
      const standing: Standing = {
        position: integerCell(cells, 0), team, logo: imageUrl(cells.eq(2).find("img").attr("src")),
        played: integerCell(cells, 4), wins3: integerCell(cells, 5), wins2: integerCell(cells, 6),
        losses1: integerCell(cells, 7), losses0: integerCell(cells, 8), noShows: integerCell(cells, 9),
        setsFor: integerCell(cells, 10), setsAgainst: integerCell(cells, 11),
        pointsFor: integerCell(cells, 12), pointsAgainst: integerCell(cells, 13), points: integerCell(cells, 14),
      };
      standings.push(standing);
      groupByTeam.set(normalizeTeamName(team), groupId);
    });
    groups.push({ id: groupId, name: `Grupo ${groupId}`, standings: standings.sort((a, b) => a.position - b.position), matches: [] });
  });

  if (groups.length !== 3 || groups.some((group) => group.standings.length === 0)) {
    throw new Error("La página de la federación no contiene las tres clasificaciones esperadas.");
  }
  for (const match of parseMatchTables($, groupByTeam)) {
    const group = groups.find((candidate) => candidate.id === match.id.split("-")[0]);
    if (group) group.matches.push(match);
  }
  return GetCompetitionResponse.parse({
    competition: COMPETITION_NAME,
    sourceUrl: SOURCE_URL, updatedAt: new Date(), stale: false,
    groups: groups.sort((a, b) => Number(a.id) - Number(b.id)),
  });
}

type RoundRequest = { sourceGroupId: string; groupId: string; type: string; round: number };
type RoundGroup = { type: string; rounds: Set<number> };

function parseRoundRequests(html: string, groups: CompetitionGroup[]): RoundRequest[] {
  const $ = load(html);
  const sourceGroups = new Map<string, RoundGroup>();
  $(".jornadass[grupo][jor][tipo]").each((_, cell) => {
    const sourceGroupId = $(cell).attr("grupo");
    const type = $(cell).attr("tipo");
    const round = Number.parseInt($(cell).attr("jor") ?? "", 10);
    if (!sourceGroupId || !type || !Number.isFinite(round) || round < 1) return;
    const existing = sourceGroups.get(sourceGroupId);
    if (existing && existing.type !== type) throw new Error(`FVBCV publicó tipos de competición distintos para ${sourceGroupId}.`);
    const group = existing ?? { type, rounds: new Set<number>() };
    group.rounds.add(round);
    sourceGroups.set(sourceGroupId, group);
  });
  if (sourceGroups.size !== groups.length) throw new Error(`Se esperaban ${groups.length} selectores de grupo y se encontraron ${sourceGroups.size}.`);

  const requests: RoundRequest[] = [];
  [...sourceGroups.entries()].forEach(([sourceGroupId, sourceGroup], index) => {
    const group = groups[index];
    if (!group) throw new Error(`No se encontró la clasificación para el grupo ${sourceGroupId}.`);
    const rounds = [...sourceGroup.rounds].sort((a, b) => a - b);
    const highestRound = rounds.at(-1) ?? 0;
    for (let round = 1; round <= highestRound; round += 1) {
      if (!sourceGroup.rounds.has(round)) throw new Error(`FVBCV no publicó el selector de la jornada ${round}.`);
    }
    for (const round of rounds) requests.push({ sourceGroupId, groupId: group.id, type: sourceGroup.type, round });
  });
  return requests;
}

async function mapWithConcurrency<T, Result>(values: T[], concurrency: number, worker: (value: T) => Promise<Result>): Promise<Result[]> {
  const results = new Array<Result>(values.length);
  let nextIndex = 0;
  await Promise.all(Array.from({ length: Math.min(concurrency, values.length) }, async () => {
    while (nextIndex < values.length) {
      const index = nextIndex++;
      results[index] = await worker(values[index]);
    }
  }));
  return results;
}

async function fetchRoundHtml(request: RoundRequest): Promise<string> {
  const response = await fetch(SOURCE_URL, {
    method: "POST",
    headers: { "User-Agent": "Mozilla/5.0 (compatible; MiLigaCVB/1.0)", Accept: "text/html", "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8" },
    body: new URLSearchParams({ nocarga: "1", jornada: String(request.round), tipo: request.type, grupo: request.sourceGroupId }),
    signal: AbortSignal.timeout(20000),
  });
  if (!response.ok) throw new Error(`FVBCV no pudo cargar el grupo ${request.groupId}, jornada ${request.round} (HTTP ${response.status}).`);
  const html = await response.text();
  if (!html.includes('class="partidos tabla')) throw new Error(`FVBCV no devolvió los partidos del grupo ${request.groupId}, jornada ${request.round}.`);
  return html;
}

async function loadCompleteSchedule(sourceHtml: string, groups: CompetitionGroup[]): Promise<CompetitionGroup[]> {
  const requests = parseRoundRequests(sourceHtml, groups);
  const groupByTeam = new Map<string, string>();
  for (const group of groups) for (const standing of group.standings) groupByTeam.set(normalizeTeamName(standing.team), group.id);
  const responses = await mapWithConcurrency(requests, 6, async (request) => ({ request, html: await fetchRoundHtml(request) }));
  const matchesByGroup = new Map<string, Map<string, Match>>();
  for (const group of groups) matchesByGroup.set(group.id, new Map());
  for (const { request, html } of responses) {
    const parsedMatches = parseMatchTables(load(html), groupByTeam, request.groupId);
    if (!parsedMatches.some((match) => match.round === request.round)) throw new Error(`FVBCV devolvió una respuesta sin partidos para la jornada ${request.round}.`);
    const groupMatches = matchesByGroup.get(request.groupId);
    if (!groupMatches) throw new Error(`No existe el grupo ${request.groupId} en el calendario.`);
    for (const match of parsedMatches) groupMatches.set(match.id, match);
  }
  return groups.map((group) => {
    const matches = [...(matchesByGroup.get(group.id)?.values() ?? [])];
    const availableRounds = new Set(matches.map((match) => match.round).filter((round): round is number => round !== null));
    const expectedRounds = new Set(requests.filter((request) => request.groupId === group.id).map((request) => request.round));
    const missingRounds = [...expectedRounds].filter((round) => !availableRounds.has(round));
    if (missingRounds.length > 0) throw new Error(`Faltan jornadas ${missingRounds.join(", ")} en el grupo ${group.id}.`);
    return { ...group, matches: matches.sort((a, b) => (a.round ?? Number.MAX_SAFE_INTEGER) - (b.round ?? Number.MAX_SAFE_INTEGER)) };
  });
}

function addChangeNotices(next: CompetitionResponse, previous: CompetitionResponse | null): CompetitionResponse {
  if (!previous) return next;
  const previousMatches = new Map<string, Match>();
  for (const group of previous.groups) for (const match of group.matches) previousMatches.set(match.id, match);
  return {
    ...next,
    groups: next.groups.map((group) => ({
      ...group,
      matches: group.matches.map((match) => {
        const oldMatch = previousMatches.get(match.id);
        if (!oldMatch) return match;
        let changeNotice: string | null = null;
        if (oldMatch.date?.toISOString().slice(0, 10) !== match.date?.toISOString().slice(0, 10) || oldMatch.time !== match.time) changeNotice = "Horario actualizado";
        else if (oldMatch.status !== match.status && match.status === "postponed") changeNotice = "Aplazamiento detectado";
        else if (oldMatch.status !== match.status && match.status === "suspended") changeNotice = "Suspensión detectada";
        else if (oldMatch.score !== match.score && match.score) changeNotice = "Resultado actualizado";
        return { ...match, changeNotice };
      }),
    })),
  };
}

async function getCompetition(forceRefresh = false): Promise<CompetitionResponse> {
  if (!forceRefresh && cachedCompetition && Date.now() - lastFetchedAt < CACHE_DURATION_MS) return cachedCompetition;
  if (refreshInFlight) return refreshInFlight;

  refreshInFlight = (async () => {
    const response = await fetch(SOURCE_URL, {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; MiLigaCVB/1.0)", Accept: "text/html" },
      signal: AbortSignal.timeout(20000),
    });
    if (!response.ok) throw new Error(`La página oficial respondió con el estado ${response.status}.`);
    const html = await response.text();
    const parsed = parseCompetition(html);
    const groups = await loadCompleteSchedule(html, parsed.groups);
    const withChanges = addChangeNotices({ ...parsed, groups }, cachedCompetition);
    await persistCompetition(withChanges);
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
  void getCompetition(true).catch((error: unknown) => logger.warn({ err: error }, "Falló la actualización horaria de FVBCV"));
}, CACHE_DURATION_MS);
hourlyRefresh.unref?.();

router.get("/competition/evolution", async (req, res) => {
  if (!process.env.DATABASE_URL) {
    res.status(503).json({ error: "El historial de rendimiento requiere una base de datos configurada." });
    return;
  }

  try {
    const { and, asc, eq } = await import("drizzle-orm");
    const {
      db,
      competitionGroups,
      competitionSeasons,
      competitionTeams,
      standingsSnapshotRows,
      standingsSnapshots,
    } = await import("@workspace/db");

    const [season] = await db.select({
      id: competitionSeasons.id,
      name: competitionSeasons.name,
      seasonKey: competitionSeasons.seasonKey,
      syncedAt: competitionSeasons.syncedAt,
    }).from(competitionSeasons).where(eq(competitionSeasons.isActive, true)).limit(1);

    if (!season) {
      res.json({ competition: null, seasonKey: null, updatedAt: null, groups: [] });
      return;
    }

    const requestedGroup = typeof req.query.groupId === "string" ? req.query.groupId : null;
    const filters = requestedGroup
      ? and(
          eq(standingsSnapshots.seasonId, season.id),
          eq(competitionGroups.sourceGroupId, requestedGroup),
        )
      : eq(standingsSnapshots.seasonId, season.id);

    const rows = await db.select({
      snapshotId: standingsSnapshots.id,
      capturedAt: standingsSnapshots.capturedAt,
      sourceGroupId: competitionGroups.sourceGroupId,
      groupName: competitionGroups.name,
      teamName: competitionTeams.name,
      teamLogo: competitionTeams.logo,
      position: standingsSnapshotRows.position,
      played: standingsSnapshotRows.played,
      wins3: standingsSnapshotRows.wins3,
      wins2: standingsSnapshotRows.wins2,
      losses1: standingsSnapshotRows.losses1,
      losses0: standingsSnapshotRows.losses0,
      noShows: standingsSnapshotRows.noShows,
      setsFor: standingsSnapshotRows.setsFor,
      setsAgainst: standingsSnapshotRows.setsAgainst,
      pointsFor: standingsSnapshotRows.pointsFor,
      pointsAgainst: standingsSnapshotRows.pointsAgainst,
      points: standingsSnapshotRows.points,
    }).from(standingsSnapshots)
      .innerJoin(competitionGroups, eq(competitionGroups.id, standingsSnapshots.groupId))
      .innerJoin(standingsSnapshotRows, eq(standingsSnapshotRows.snapshotId, standingsSnapshots.id))
      .innerJoin(competitionTeams, eq(competitionTeams.id, standingsSnapshotRows.teamId))
      .where(filters)
      .orderBy(asc(standingsSnapshots.capturedAt), asc(standingsSnapshotRows.position));

    const groups = new Map<string, {
      id: string;
      name: string;
      snapshots: Map<number, {
        id: number;
        capturedAt: Date;
        standings: Array<{
          team: string;
          logo: string | null;
          position: number;
          played: number;
          wins3: number;
          wins2: number;
          losses1: number;
          losses0: number;
          noShows: number;
          setsFor: number;
          setsAgainst: number;
          pointsFor: number;
          pointsAgainst: number;
          points: number;
        }>;
      }>;
    }>();

    for (const row of rows) {
      let group = groups.get(row.sourceGroupId);
      if (!group) {
        group = { id: row.sourceGroupId, name: row.groupName, snapshots: new Map() };
        groups.set(row.sourceGroupId, group);
      }
      let snapshot = group.snapshots.get(row.snapshotId);
      if (!snapshot) {
        snapshot = { id: row.snapshotId, capturedAt: row.capturedAt, standings: [] };
        group.snapshots.set(row.snapshotId, snapshot);
      }
      snapshot.standings.push({
        team: row.teamName,
        logo: row.teamLogo,
        position: row.position,
        played: row.played,
        wins3: row.wins3,
        wins2: row.wins2,
        losses1: row.losses1,
        losses0: row.losses0,
        noShows: row.noShows,
        setsFor: row.setsFor,
        setsAgainst: row.setsAgainst,
        pointsFor: row.pointsFor,
        pointsAgainst: row.pointsAgainst,
        points: row.points,
      });
    }

    res.json({
      competition: season.name,
      seasonKey: season.seasonKey,
      updatedAt: season.syncedAt,
      groups: [...groups.values()].map((group) => ({
        id: group.id,
        name: group.name,
        snapshots: [...group.snapshots.values()],
      })),
    });
  } catch (error) {
    logger.error({ err: error }, "No se pudo consultar la evolución de FVBCV");
    res.status(500).json({ error: "No se pudo consultar la evolución de la competición." });
  }
});

router.get("/competition", async (req, res) => {
  const forceRefresh = req.query.refresh === "true" || req.query.refresh === "1";
  try {
    res.json(await getCompetition(forceRefresh));
  } catch {
    res.status(502).json({ error: "No se pudieron obtener los datos oficiales. Inténtalo de nuevo más tarde." });
  }
});

export default router;
