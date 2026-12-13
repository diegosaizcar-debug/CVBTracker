import assert from "node:assert/strict";
import {
  competitionGroups,
  competitionMatches,
  competitionSeasons,
  db,
  pool,
  standingsSnapshots,
  standingsSnapshotRows,
  teamStandings,
} from "@workspace/db";
import { syncCurrentCompetition } from "@workspace/db/sync-current-season";

const standing = {
  position: 1,
  team: "Equipo A",
  logo: null,
  played: 1,
  wins3: 1,
  wins2: 0,
  losses1: 0,
  losses0: 0,
  noShows: 0,
  setsFor: 3,
  setsAgainst: 0,
  pointsFor: 75,
  pointsAgainst: 55,
  points: 3,
};

const match = {
  id: "1-1-EQUIPO A-EQUIPO B",
  round: 1,
  date: new Date("2026-09-20T12:00:00.000Z"),
  time: "10:00",
  homeTeam: "Equipo A",
  homeLogo: null,
  awayTeam: "Equipo B",
  awayLogo: null,
  score: null,
  venue: null,
  status: "scheduled" as const,
  statusLabel: "Programado",
  changeNotice: null,
};

const baseData = {
  competition: "FVBCV test 2026–2027",
  sourceUrl: "https://fvbcv.com/competiciones/test-2026-2027/",
  updatedAt: new Date(),
  stale: false,
  groups: [
    {
      id: "1",
      name: "Grupo 1",
      standings: [standing],
      matches: [match],
    },
  ],
} satisfies Parameters<typeof syncCurrentCompetition>[0];

async function main() {
  await syncCurrentCompetition(baseData);

  let seasons = await db.select().from(competitionSeasons);
  assert.equal(seasons.length, 1, "first sync should create one active season");
  assert.equal(seasons[0]?.seasonKey, "2026-2027");

  let snapshots = await db.select().from(standingsSnapshots);
  assert.equal(snapshots.length, 1, "first sync should capture initial standings");

  const changedData = {
    ...baseData,
    updatedAt: new Date(Date.now() + 1_000),
    groups: [
      {
        ...baseData.groups[0]!,
        standings: [{ ...standing, points: 6, played: 2 }],
      },
    ],
  };
  await syncCurrentCompetition(changedData);
  snapshots = await db.select().from(standingsSnapshots);
  assert.equal(snapshots.length, 2, "changed standings should create a new snapshot");

  await syncCurrentCompetition({
    ...changedData,
    updatedAt: new Date(Date.now() + 2_000),
  });
  snapshots = await db.select().from(standingsSnapshots);
  assert.equal(snapshots.length, 2, "unchanged standings should not create duplicate snapshots");

  const revisedData = {
    ...changedData,
    updatedAt: new Date(Date.now() + 2_500),
    groups: [
      {
        ...changedData.groups[0]!,
        standings: [{ ...standing, team: "Equipo B", points: 6, played: 2 }],
        matches: [],
      },
    ],
  };
  await syncCurrentCompetition(revisedData);

  const liveStandingsAfterRemoval = await db.select().from(teamStandings);
  const liveMatchesAfterRemoval = await db.select().from(competitionMatches);
  snapshots = await db.select().from(standingsSnapshots);
  const historicalRowsAfterRemoval = await db.select().from(standingsSnapshotRows);
  assert.equal(liveStandingsAfterRemoval.length, 1, "teams missing from the source should leave live standings");
  assert.equal(liveMatchesAfterRemoval.length, 0, "fixtures missing from the source should be removed");
  assert.equal(snapshots.length, 3, "removing a team from current standings should create a snapshot");
  assert.equal(historicalRowsAfterRemoval.length, 3, "departed teams must remain in historical snapshot rows");

  const nextSeason = {
    ...revisedData,
    competition: "FVBCV test 2027–2028",
    sourceUrl: "https://fvbcv.com/competiciones/test-2027-2028/",
    updatedAt: new Date(Date.now() + 4_000),
    groups: [
      {
        ...changedData.groups[0]!,
        standings: [{ ...standing, points: 9, played: 3 }],
      },
    ],
  };
  await syncCurrentCompetition(nextSeason);

  seasons = await db.select().from(competitionSeasons);
  assert.equal(seasons.length, 1, "season rollover should remove the previous season");
  assert.equal(seasons[0]?.seasonKey, "2027-2028");
  assert.equal(seasons[0]?.isActive, true);

  const groups = await db.select().from(competitionGroups);
  const matches = await db.select().from(competitionMatches);
  const currentStandings = await db.select().from(teamStandings);
  snapshots = await db.select().from(standingsSnapshots);
  const snapshotRows = await db.select().from(standingsSnapshotRows);

  assert.equal(groups.length, 1);
  assert.equal(matches.length, 1, "the new season should persist its published fixtures");
  assert.equal(currentStandings.length, 1);
  assert.equal(currentStandings[0]?.points, 9);
  assert.equal(snapshots.length, 1, "old-season snapshots should be cascaded away");
  assert.equal(snapshotRows.length, 1);

  console.log("FVBCV current-season sync integration test passed.");
}

try {
  await main();
} finally {
  await pool.end();
}
