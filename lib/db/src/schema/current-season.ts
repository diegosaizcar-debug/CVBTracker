import {
  boolean,
  date,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

export const competitionSeasons = pgTable(
  "competition_seasons",
  {
    id: serial("id").primaryKey(),
    seasonKey: text("season_key").notNull(),
    name: text("name").notNull(),
    sourceUrl: text("source_url").notNull(),
    isActive: boolean("is_active").notNull().default(true),
    syncedAt: timestamp("synced_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    seasonKeyUnique: uniqueIndex("competition_seasons_season_key_uq").on(table.seasonKey),
  }),
);

export const competitionGroups = pgTable(
  "competition_groups",
  {
    id: serial("id").primaryKey(),
    seasonId: integer("season_id")
      .notNull()
      .references(() => competitionSeasons.id, { onDelete: "cascade" }),
    sourceGroupId: text("source_group_id").notNull(),
    name: text("name").notNull(),
  },
  (table) => ({
    groupUnique: uniqueIndex("competition_groups_season_source_uq").on(
      table.seasonId,
      table.sourceGroupId,
    ),
  }),
);

export const competitionTeams = pgTable(
  "competition_teams",
  {
    id: serial("id").primaryKey(),
    seasonId: integer("season_id")
      .notNull()
      .references(() => competitionSeasons.id, { onDelete: "cascade" }),
    groupId: integer("group_id")
      .notNull()
      .references(() => competitionGroups.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    normalizedName: text("normalized_name").notNull(),
    logo: text("logo"),
  },
  (table) => ({
    teamUnique: uniqueIndex("competition_teams_season_group_name_uq").on(
      table.seasonId,
      table.groupId,
      table.normalizedName,
    ),
  }),
);

export const competitionMatches = pgTable(
  "competition_matches",
  {
    id: serial("id").primaryKey(),
    seasonId: integer("season_id")
      .notNull()
      .references(() => competitionSeasons.id, { onDelete: "cascade" }),
    groupId: integer("group_id")
      .notNull()
      .references(() => competitionGroups.id, { onDelete: "cascade" }),
    sourceMatchId: text("source_match_id").notNull(),
    round: integer("round"),
    matchDate: date("match_date"),
    time: text("time"),
    homeTeam: text("home_team").notNull(),
    homeLogo: text("home_logo"),
    awayTeam: text("away_team").notNull(),
    awayLogo: text("away_logo"),
    score: text("score"),
    venue: text("venue"),
    status: text("status").notNull(),
    statusLabel: text("status_label").notNull(),
    changeNotice: text("change_notice"),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    matchUnique: uniqueIndex("competition_matches_season_source_uq").on(
      table.seasonId,
      table.sourceMatchId,
    ),
  }),
);

export const teamStandings = pgTable(
  "team_standings",
  {
    id: serial("id").primaryKey(),
    seasonId: integer("season_id")
      .notNull()
      .references(() => competitionSeasons.id, { onDelete: "cascade" }),
    groupId: integer("group_id")
      .notNull()
      .references(() => competitionGroups.id, { onDelete: "cascade" }),
    teamId: integer("team_id")
      .notNull()
      .references(() => competitionTeams.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    played: integer("played").notNull(),
    wins3: integer("wins_3").notNull(),
    wins2: integer("wins_2").notNull(),
    losses1: integer("losses_1").notNull(),
    losses0: integer("losses_0").notNull(),
    noShows: integer("no_shows").notNull(),
    setsFor: integer("sets_for").notNull(),
    setsAgainst: integer("sets_against").notNull(),
    pointsFor: integer("points_for").notNull(),
    pointsAgainst: integer("points_against").notNull(),
    points: integer("points").notNull(),
    capturedAt: timestamp("captured_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    teamStandingUnique: uniqueIndex("team_standings_season_team_uq").on(
      table.seasonId,
      table.teamId,
    ),
  }),
);

export const standingsSnapshots = pgTable("standings_snapshots", {
  id: serial("id").primaryKey(),
  seasonId: integer("season_id")
    .notNull()
    .references(() => competitionSeasons.id, { onDelete: "cascade" }),
  groupId: integer("group_id")
    .notNull()
    .references(() => competitionGroups.id, { onDelete: "cascade" }),
  capturedAt: timestamp("captured_at", { withTimezone: true }).notNull().defaultNow(),
});

export const standingsSnapshotRows = pgTable(
  "standings_snapshot_rows",
  {
    id: serial("id").primaryKey(),
    snapshotId: integer("snapshot_id")
      .notNull()
      .references(() => standingsSnapshots.id, { onDelete: "cascade" }),
    teamId: integer("team_id")
      .notNull()
      .references(() => competitionTeams.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    played: integer("played").notNull(),
    wins3: integer("wins_3").notNull(),
    wins2: integer("wins_2").notNull(),
    losses1: integer("losses_1").notNull(),
    losses0: integer("losses_0").notNull(),
    noShows: integer("no_shows").notNull(),
    setsFor: integer("sets_for").notNull(),
    setsAgainst: integer("sets_against").notNull(),
    pointsFor: integer("points_for").notNull(),
    pointsAgainst: integer("points_against").notNull(),
    points: integer("points").notNull(),
  },
  (table) => ({
    snapshotTeamUnique: uniqueIndex("standings_snapshot_rows_snapshot_team_uq").on(
      table.snapshotId,
      table.teamId,
    ),
  }),
);
