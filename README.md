# RedCube Producer

Runs every RedCube Creative video project from signed contract to final delivery.
Design doc: https://claude.ai/artifact/H3MvspMreqCwFQmJX6ukKT

## Phase 1 (in progress)
- Sign-in; team, roles, groups and per-project permission checkboxes (outside people included)
- Project types that pre-tick the Begin Project checklist and build the step timeline
- Contract PDF upload; Claude reads the terms (button press only); a person confirms them
- Directory: clients and contacts, crew, talent, post contractors, location contacts
- Shoot days, locations, crew/talent bookings
- Client intake form on a private, expiring link (concept, dates, client team, uploads)
- Call sheet with gates, a shareable read-only link, and 21/10/3-day reminders
- Emails outbox (drafts until Gmail is connected)

## Run locally
```bash
npm install
# Postgres: set DATABASE_URL (defaults to postgres://postgres@127.0.0.1:5433/redcube)
npx drizzle-kit migrate
npx tsx scripts/seed.ts        # RedCube team, roles, groups, project types
npm run dev
```
Environment: `DATABASE_URL`, `SESSION_SECRET` (long random string), `APP_URL` (public URL for links),
`ANTHROPIC_API_KEY` (optional; enables "Read terms with Claude").

Seeded logins use placeholder emails (`brian@redcube.local` etc., password `changeme`). Change them on Team and access before real use.
