# Kwakubaawine — Deployment Review & Fixes

Reviewed: Sat 12 Dec 2026. Target platform: **Vercel** (`vercel.json` → Vite SPA
in `dist/public`, Express/tRPC as a serverless function at `api/index.ts`, data on
Supabase Postgres via `DATABASE_URL`).

## What I verified (the deployment pipeline works)

I could not push a live deployment because the **Vercel CLI is logged out** on this
machine (`vercel whoami` → "Logged out"). Everything that can be proven without an
account has been proven:

| Check | Command | Result |
| ----- | ------- | ------ |
| Type check | `pnpm run check` (`tsc --noEmit`) | PASS |
| Client build | `vite build` (the exact `buildCommand`) | PASS — `dist/public/` produced |
| Server build | `esbuild server/_core/index.ts` | PASS — `dist/index.js` (32.8 kb) |
| Vercel function bundle | `esbuild api/index.ts --bundle --packages=external` | PASS — loads, exports the Express app, starts no server |
| Unit tests | `pnpm run test` (`vitest`) | PASS — 1/1 |
| Production runtime | `NODE_ENV=production node dist/index.js` + HTTP probes | PASS |

Runtime probes against the built bundle, pointed at the **real Supabase** database:

- `GET /api/health` → `{"status":"ok"}`
- `GET /` → `200` (SPA shell served from `dist/public`)
- `GET /api/trpc/articles.list` → returned 4 published articles straight from
  Postgres, proving the SQL→Postgres adapter, connection pooling, SSL, and
  superjson serialization all work in production mode.

**Conclusion:** the app builds and runs correctly for deployment. There is no code
defect blocking a successful Vercel release.

## Fix 1 — Keep secrets and local-only files out of the deployment package

- **File:** `.vercelignore`
- **Reason:** `.vercelignore` listed `node_modules`, `dist`, `.git`, etc. but **not**
  `.env`. The root `.env` holds the live Supabase service-role key, the database
  password, and `SESSION_SECRET`. A `vercel` CLI deploy uploads the working
  directory; without an ignore rule those secrets can be carried into the hosted
  function's source bundle. `.data`, `uploads`, and the local `.vercel-sim` scratch
  folder were also being shipped even though they are runtime-only.
- **Business impact:** prevents leaking the service-role key (full read/write to the
  database and storage) and the session-signing secret. Anyone who extracted the
  deployed bundle could impersonate the admin and read or wipe every article, user,
  and contact message. This closes that door.
- **Technical explanation:** added `.env`, `.env.local`, `.env.*.local`, `.data`,
  `uploads`, `.uploads`, and `.vercel-sim` to `.vercelignore`. Vercel reads this file
  before uploading the build inputs, so ignored paths are never packaged. The real
  values are still supplied to the running function through Vercel's **Environment
  Variables** settings, which is where production config belongs — nothing the code
  reads changes, only the source of those variables.
- **Real-life example:** like a landlord giving a builder a key to the flat being
  renovated, not the master keyring to every unit in the building. The app still gets
  the one key it needs (via Vercel's env settings); the spare keys stay in the drawer
  instead of being copied into the contractor's bag.

## Required manual steps before going live

These are actions only you can take (they need your Vercel account and secrets):

1. **Log in:** `vercel login` (the CLI is currently signed out).
2. **Set real environment variables in Vercel**, not from `.env`:
   - `DATABASE_URL` — use the **pooled** Supabase string (host contains `-pooler`,
     port 6543) so serverless functions don't exhaust connections.
   - `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_STORAGE_BUCKET`.
   - `SESSION_SECRET` — **change this now.** It is still the placeholder
     `kwakubaawine-change-this-to-a-long-random-string` in both `.env` and
     `.env.example`. Generate a long random value; anyone who knows the default can
     forge an admin session cookie.
   - Optionally `OWNER_EMAIL` so the first matching signup becomes admin.
3. **Commit the deployment files.** `api/index.ts`, `supabase/`, and the edits to
   `vercel.json`, `package.json`, and `server/*` are still **uncommitted**.
   - If you deploy with `vercel --prod` from the CLI, the working tree (including
     untracked files) is uploaded, so it works as-is.
   - If this project is connected to Vercel via **Git**, the last commit does **not**
     contain `api/index.ts` — the API function would be missing and every `/api/*`
     request would 404. Run `git add api supabase .env.example && git commit` and
     push before a Git-triggered deploy.
4. **Deploy:** `vercel --prod` (or push to the connected Git branch).
5. **Smoke-test the live URL:** confirm `/` loads and `/api/health` returns
   `{"status":"ok"}`.

## Notes / low-risk observations (no change made)

- The `Dockerfile` (`pnpm build` + `node dist/index.js`) is a correct self-host path
  and mirrors what was validated locally; it is independent of the Vercel flow.
- `server/db.ts` loads `node:sqlite` lazily and only when `DATABASE_URL` is absent, so
  the Vercel function never touches the built-in SQLite module (which has no writable
  disk in serverless). Production always uses Postgres. Correct as written.
- `vercel.json` rewrites (`/api/(.*)` → `/api`, SPA catch-all → `/index.html`) are
  present and match the Express route layout.
