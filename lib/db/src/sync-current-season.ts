import { and, eq, inArray, ne, notInArray } from "drizzle-orm";
import type { CompetitionResponse } from "@workspace/api-zod";
import { db } from "./index";
import {
  competitionGroups,
  competitionMatches,
  competitionSeasons,
  competitionTeams,
  standingsSnapshotRows,
  standingsSnapshots,
  teamStandings,
} from "./schema";

function normalizeTeamName(value: string): string {
  return value.normalize("NFD").replace(/\p{Diacritic}/gu, "").toUpperCase().replace(/[^A-Z0-9]+/g, " ").trim();
}

function sameStanding(
  previous: typeof teamStandings.$inferSelect,
  next: CompetitionResponse["groups"][number]["standings"][number],
): boolean {
  return previous.position === next.position &&
    previous.played === next.played &&
    previous.wins3 === next.wins3 &&
    previous.wins2 === next.wins2 &&
    previous.losses1 === next.losses1 &&
    previous.losses0 === next.losses0 &&
    previous.noShows === next.noShows &&
    previous.setsFor === next.setsFor &&
    previous.setsAgainst === next.setsAgainst &&
    previous.pointsFor === next.pointsFor &&
    previous.pointsAgainst === next.pointsAgainst &&
    previous.points === next.points;
}

export async function syncCurrentCompetition(data: CompetitionResponse): Promise<void> {
  const seasonKey = data.sourceUrl.match(/(\d{4}-\d{4})/)?.[1] ?? "current";
  await db.transaction(async (tx) => {
    await tx.update(competitionSeasons).set({ isActive: false, updatedAt: new Date() });
    const [season] = await tx.insert(competitionSeasons).values({
      seasonKey,
      name: data.competition,
      sourceUrl: data.sourceUrl,
      isActive: true,
      syncedAt: data.updatedAt,
      updatedAt: new Date(),
    }).onConflictDoUpdate({
      target: competitionSeasons.seasonKey,
      set: {
        name: data.competition,
        sourceUrl: data.sourceUrl,
        isActive: true,
        syncedAt: data.updatedAt,
        updatedAt: new Date(),
      },
    }).returning({ id: competitionSeasons.id });

    if (!season) throw new Error("No se pudo guardar la temporada activa.");
    const oldSeasons = await tx.select({ id: competitionSeasons.id })
      .from(competitionSeasons)
      .where(ne(competitionSeasons.id, season.id));
    for (const oldSeason of oldSeasons) {
      await tx.delete(competitionSeasons).where(eq(competitionSeasons.id, oldSeason.id));
    }

    for (const group of data.groups) {
      const [savedGroup] = await tx.insert(competitionGroups).values({
        seasonId: season.id,
        sourceGroupId: group.id,
        name: group.name,
      }).onConflictDoUpdate({
        target: [competitionGroups.seasonId, competitionGroups.sourceGroupId],
        set: { name: group.name },
      }).returning({ id: competitionGroups.id });
      if (!savedGroup) throw new Error(`No se pudo guardar el grupo ${group.id}.`);

      const teamIds = new Map<string, number>();
      let standingsChanged = false;
      for (const standing of group.standings) {
        const normalizedName = normalizeTeamName(standing.team);
        const [team] = await tx.insert(competitionTeams).values({
          seasonId: season.id,
          groupId: savedGroup.id,
          name: standing.team,
          normalizedName,
          logo: standing.logo,
        }).onConflictDoUpdate({
          target: [competitionTeams.seasonId, competitionTeams.groupId, competitionTeams.normalizedName],
          set: { name: standing.team, logo: standing.logo },
        }).returning({ id: competitionTeams.id });
        if (!team) throw new Error(`No se pudo guardar el equipo ${standing.team}.`);
        teamIds.set(normalizedName, team.id);

        const [existing] = await tx.select().from(teamStandings).where(and(
          eq(teamStandings.seasonId, season.id),
          eq(teamStandings.teamId, team.id),
        )).limit(1);
        if (!existing || !sameStanding(existing, standing)) standingsChanged = true;

        await tx.insert(teamStandings).values({
          seasonId: season.id,
          groupId: savedGroup.id,
          teamId: team.id,
          position: standing.position,
          played: standing.played,
          wins3: standing.wins3,
          wins2: standing.wins2,
          losses1: standing.losses1,
          losses0: standing.losses0,
          noShows: standing.noShows,
          setsFor: standing.setsFor,
          setsAgainst: standing.setsAgainst,
          pointsFor: standing.pointsFor,
          pointsAgainst: standing.pointsAgainst,
          points: standing.points,
        }).onConflictDoUpdate({
          target: [teamStandings.seasonId, teamStandings.teamId],
          set: {
            groupId: savedGroup.id,
            position: standing.position,
            played: standing.played,
            wins3: standing.wins3,
            wins2: standing.wins2,
            losses1: standing.losses1,
            losses0: standing.losses0,
            noShows: standing.noShows,
            setsFor: standing.setsFor,
            setsAgainst: standing.setsAgainst,
            pointsFor: standing.pointsFor,
            pointsAgainst: standing.pointsAgainst,
            points: standing.points,
            capturedAt: new Date(),
          },
        });
      }

      // Keep departed teams for historical snapshots, but never leave them in the live table.
      const currentTeamIds = [...teamIds.values()];
      const existingStandingTeams = await tx.select({ teamId: teamStandings.teamId })
        .from(teamStandings)
        .where(eq(teamStandings.groupId, savedGroup.id));
      const removedTeamIds = existingStandingTeams
        .map((row) => row.teamId)
        .filter((teamId) => !currentTeamIds.includes(teamId));
      if (removedTeamIds.length > 0) {
        standingsChanged = true;
        await tx.delete(teamStandings).where(and(
          eq(teamStandings.groupId, savedGroup.id),
          inArray(teamStandings.teamId, removedTeamIds),
        ));
      }

      const currentMatchIds = group.matches.map((match) => match.id);
      if (currentMatchIds.length > 0) {
        await tx.delete(competitionMatches).where(and(
          eq(competitionMatches.groupId, savedGroup.id),
          notInArray(competitionMatches.sourceMatchId, currentMatchIds),
        ));
      } else {
        await tx.delete(competitionMatches).where(eq(competitionMatches.groupId, savedGroup.id));
      }

      for (const match of group.matches) {
        await tx.insert(competitionMatches).values({
          seasonId: season.id,
          groupId: savedGroup.id,
          sourceMatchId: match.id,
          round: match.round,
          matchDate: match.date ? match.date.toISOString().slice(0, 10) : null,
          time: match.time,
          homeTeam: match.homeTeam,
          homeLogo: match.homeLogo,
          awayTeam: match.awayTeam,
          awayLogo: match.awayLogo,
          score: match.score,
          venue: match.venue,
          status: match.status,
          statusLabel: match.statusLabel,
          changeNotice: match.changeNotice,
          updatedAt: new Date(),
        }).onConflictDoUpdate({
          target: [competitionMatches.seasonId, competitionMatches.sourceMatchId],
          set: {
            groupId: savedGroup.id,
            round: match.round,
            matchDate: match.date ? match.date.toISOString().slice(0, 10) : null,
            time: match.time,
            homeTeam: match.homeTeam,
            homeLogo: match.homeLogo,
            awayTeam: match.awayTeam,
            awayLogo: match.awayLogo,
            score: match.score,
            venue: match.venue,
            status: match.status,
            statusLabel: match.statusLabel,
            changeNotice: match.changeNotice,
            updatedAt: new Date(),
          },
        });
      }

      if (standingsChanged) {
        const [snapshot] = await tx.insert(standingsSnapshots).values({
          seasonId: season.id,
          groupId: savedGroup.id,
          capturedAt: new Date(),
        }).returning({ id: standingsSnapshots.id });
        if (!snapshot) throw new Error(`No se pudo crear el snapshot del grupo ${group.id}.`);

        for (const standing of group.standings) {
          const teamId = teamIds.get(normalizeTeamName(standing.team));
          if (!teamId) continue;
          await tx.insert(standingsSnapshotRows).values({
            snapshotId: snapshot.id,
            teamId,
            position: standing.position,
            played: standing.played,
            wins3: standing.wins3,
            wins2: standing.wins2,
            losses1: standing.losses1,
            losses0: standing.losses0,
            noShows: standing.noShows,
            setsFor: standing.setsFor,
            setsAgainst: standing.setsAgainst,
            pointsFor: standing.pointsFor,
            pointsAgainst: standing.pointsAgainst,
            points: standing.points,
          });
        }
      }
    }
  });
}
