# Acadia Safe — Campus Safety Hub

The current `main` application is a React/Vite dashboard with an Express API and PostgreSQL session/data storage. Firebase integration files and Cloud Functions are also present, but dashboard sign-in uses `/api/login`, not Firebase Authentication.

**Live status:** not live yet — blocked by an unconfirmed deployment URL, production configuration and security review. No live deployment has been verified. Local development runs at http://localhost:5000.

The [runtime and CI fixes (PR #2)](https://github.com/Amartya2001-droid/campus-safety-hub/pull/2) and [agent instructions/status documentation (PR #3)](https://github.com/Amartya2001-droid/campus-safety-hub/pull/3) are merged. Historical CI passed on the Day 1 main revision (`7dde158`): [post-merge run](https://github.com/Amartya2001-droid/campus-safety-hub/actions/runs/42916033687).

**Ship-week release gate (Nov 30, 2026): not shippable yet.** The [test audit (PR #19)](https://github.com/Amartya2001-droid/campus-safety-hub/pull/19) and [patrol/account-cache boundary fix (PR #20)](https://github.com/Amartya2001-droid/campus-safety-hub/pull/20) are merged. The P0 notification/account-isolation slice remains unstarted; broadcast delivery receipts are absent from main. Passing local suites does not clear those gaps or the production security/provisioning gate. Amartya owns production `SECRET_KEY`, `DATABASE_URL`, `SESSION_SECRET`, topology and authorized StarRez/Firebase configuration. See the [final ship note](DAILY-LOG.md#ship-week--day-7--campus-safety-hub) and [Nov 30 evidence](audit/ship-week-day7/results.json).

## Run locally

Use Node.js 20 (`nvm use`) and a disposable local PostgreSQL database:

```bash
npm ci
export DATABASE_URL=postgresql://postgres@localhost:5432/postgres
# Set SESSION_SECRET through your local environment; never commit it.
npm run dev
```

`npm run dev` runs Express and Vite together. `npm run dev:web` runs only Vite for UI work; authenticated API flows require Express. The database schema, demo accounts and campus locations are initialized automatically. The existing demo seed uses shared passwords: use only disposable local data. Production use requires removing/replacing those accounts and configuring a strong session secret.

To test production serving locally:

```bash
npm run build
npm start
```

Login waits for PostgreSQL session persistence before returning success; a failed session write returns 503. A regression test injects delayed and rejected session writes rather than relying on retries.

Production cookies require HTTPS (including correct trusted proxy configuration); development cookies support localhost HTTP. The server listens on port 5000.

## Verified and blocked

Day 1 checks used local PostgreSQL and local MongoDB only; no production data was touched.

- The web lint, TypeScript check, Vitest suite and production build pass. Functions compile with `cd functions && npm ci && npm run build`.
- The runtime smoke test checks development and production startup, SPA fallback, login validation, cookie flags, session persistence and logout against a disposable database.
- Chromium sign-in and all eight dashboard routes load without page errors. Empty queues render, the map shows seeded locations, and reports show the unconfigured StarRez state. External StarRez integration, Firebase delivery and a deployed URL are not verified.
- StarRez reports require an authorized instance URL and account. Current code stores the login password in the session for forwarding to StarRez; this and broad role access need a security review before production.
- Default/demo users and development signing-key fallbacks in existing code are production blockers. Do not expose this application as a real emergency service on this evidence.

## Checks and CI

```bash
npm run ci
# Requires a disposable PostgreSQL database; injects delayed/failing session writes in an isolated schema.
DATABASE_URL=postgresql://postgres@localhost:5432/postgres node --test scripts/session-persistence.test.mjs
# Requires a disposable PostgreSQL database; initializes/seeds tables and temporarily creates a test user.
DATABASE_URL=postgresql://postgres@localhost:5432/postgres npm run test:smoke
cd functions && npm ci && npm run build
```

GitHub Actions runs these checks on pushes and PRs using Node.js 20 and a disposable PostgreSQL service. The ship-week Day 1 audit (Nov 24, 2026) collected 21 frontend tests across five files, including one original tautological example; the runtime smoke tests supply additional gateway/session coverage. See [DAILY-LOG.md](DAILY-LOG.md) and [audit evidence](audit/ship-week-day1/results.json) for actual counts and verification gaps. Functions have a build check, not a validated integration suite.

## FastAPI service

The optional clean [FastAPI service](backend/README.md) handles campus-location CRUD, SOS and escort list/create/status operations, dashboard summary/live-map reads, and staff broadcast feed publishing through the existing Express session gateway and PostgreSQL tables. Set `FASTAPI_URL` on Express and privately supply the same required `SECRET_KEY` to both processes. FastAPI refuses startup without a suitable key. See the backend README for exact installation, configuration, trust boundaries and tests.

The migrated paths enforce role/ownership checks. Live overlays exclude unusable legacy coordinates and expired patrols, with explicit Unavailable/stale/Retry states. The escort UI uses the staff account name and does not invent an ETA. Broadcast publication stores a dashboard message and local notification atomically; it does not provide device push delivery or DND bypass. The dashboard summary reports StarRez configuration, not verified connectivity.

Login and the remaining Express routes are not replaced; the broader migration/security review is incomplete. No external API key is needed for these slices, and no deployment is claimed.

## Browser end-to-end tests

The separate [Java/Maven/Selenium suite](e2e/README.md) runs headlessly against the rebuilt app. It covers valid/invalid login, session persistence, logout, all eight direct SPA routes, a campus-map write, and the SOS Assign → En Route → Resolve and escort Assign → Start → Completed workflows through FastAPI. `APP_BASE_URL` defaults to `http://localhost:5000`; account credentials come from environment variables. Its dedicated CI workflow uses disposable PostgreSQL and a local HTTPS production stack. See the suite README for prerequisites, fixture cleanup and commands.

## Held FastAPI / MongoDB / Expo proposal (PR #1)

The original MongoDB backend and student Expo app `frontend/` exist only in [PR #1](https://github.com/Amartya2001-droid/campus-safety-hub/pull/1), and are not part of this clean PostgreSQL slice. That PR adds 36 files and is substantially broader than its dependency-fix title. It has not been merged.

The proposed backend started locally with its runtime dependencies installed separately. Its existing `backend_test.py` script passed 28/28 checks when redirected to a disposable local MongoDB server. This does **not** establish a reproducible full install: `pip install -r backend/requirements.txt` fails because `emergentintegrations==0.1.0` is unavailable from the configured index. `pytest` in `backend/` collects no tests.

Backend configuration actually uses `MONGO_URL`, optional `DB_NAME` (default `acadia_safe`), and `SECRET_KEY` (not the `JWT_SECRET_KEY` named in PR #1's README). Never use its hardcoded fallback signing key. Firebase bridging additionally requires an authorized `FIREBASE_SERVICE_ACCOUNT_JSON`; that integration was not tested.

The backend API test script hardcodes an external preview URL. For Day 1 it was imported and `BASE_URL` overridden to localhost, avoiding writes to that external service. The script does not exit nonzero on failed checks, so it is not yet a reliable CI gate. See the PR review for dependency findings and merge blockers.

## Firebase files

Optional Firebase client values are listed as empty entries in `.env.example`, `.env.development.example` and `.env.production.example`. Supply authorized values privately; do not invent them. The Functions source is in `functions/src`. Firestore rules/indexes and emulator settings are included. Firebase Hosting deployment is not configured or verified by these files. Avoid running the existing seed script against a real project: it deletes users outside its seed list.

## Agent workflow and daily log

Follow [AGENTS.md](AGENTS.md). Issues are disabled, so [DAILY-LOG.md](DAILY-LOG.md) is the daily log, maintained through pull requests. No merge or deployment is implied by passing local checks.

## Ship-week account-boundary regression slice

Patrol check-in history is limited to the assigned student and admin/safety-official staff. Only the assigned student can record departure during an active, unexpired shift; hidden/missing check-ins return 404 and rejected departures do not change the row. Staff inspection is read-only for check-in actions. Successful login/logout cancels pending React Query reads and clears cached account data before switching identity.

`DATABASE_URL=<disposable PostgreSQL URL> node --test scripts/patrol-boundaries.test.mjs` exercises real role logins and ownership through the production session server (port 5000), using a temporary schema that is removed afterward. It requires CREATE SCHEMA/table permissions, not a mock database. CI runs this regression; Selenium adds real role/two-account browser coverage on the enabled FastAPI stack. See [E2E setup](e2e/README.md) and [DAILY-LOG.md](DAILY-LOG.md) for results and remaining gaps. This bounded fix does not resolve the legacy global notification queries or establish complete authorization for every endpoint.

Live status remains **not live yet**: Amartya owns production signing/session keys, database provisioning and deployment topology. No verified public demo URL is available.
