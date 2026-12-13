# FVBCV current-season data engine

The API stores only the active FVBCV competition season. Standings snapshots are retained within that season so the app can compare team performance over time. When the source URL identifies a new season (for example, `2027-2028`), the next successful sync activates it and deletes records from the previous season.

## Required API environment

Configure these variables on the API server deployment:

- `DATABASE_URL`: PostgreSQL connection string. Required for persistence; without it, the scraper still serves live data but does not save snapshots.
- `FVBCV_COMPETITION_URL`: optional official FVBCV competition page. Defaults to the Cadete Masculino Zonal 2026–2027 page currently configured in the API.
- `FVBCV_COMPETITION_NAME`: optional display name for that competition. Update it together with the URL when the season changes.

The season key is inferred from a `YYYY-YYYY` segment in the source URL. Keep that year range in the URL so automatic season rollover can distinguish seasons.

## Initialize or update the database

From the repository root, with `DATABASE_URL` configured in the shell:

```bash
pnpm install --frozen-lockfile
pnpm --filter @workspace/db push
```

This applies the Drizzle schema to the configured PostgreSQL database. Run it against the intended database before deploying the API changes.

## Performance history API

`GET /api/competition/evolution` returns the current season's standings snapshots grouped by FVBCV group. Each snapshot contains the team-level standings captured at that point, including position, points, sets and match totals. Use `?groupId=1` to request one group. This endpoint requires `DATABASE_URL`; it returns HTTP 503 when persistence is not configured.

## Sync behavior

- A successful refresh of `GET /api/competition` persists the current competition.
- The API refresh cache is one hour; a request with `?refresh=true` forces a source refresh.
- The current standings are upserted, and a full group snapshot is recorded when the standings change.
- Matches are upserted by their source match ID.
- Previous seasons are intentionally not retained. Season rollover deletes their competition, match, standings, and snapshot records via cascading foreign keys.

## Validation

The GitHub Actions workflow typechecks shared libraries and the API server, then builds the API server. A real PostgreSQL integration check still requires a provisioned database and `DATABASE_URL`; CI does not modify or provision production data.
