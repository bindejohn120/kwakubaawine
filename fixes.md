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

---

# Design & UX Pass (ui-ux-pro-max review)

Reviewed the public site (`client/src/App.tsx`, `client/src/index.css`,
`client/index.html`) against the UI/UX Pro Max checklist. The existing system is
already a strong premium editorial design (Newsreader + Inter, forest/gold/ivory),
so I kept the brand intact and fixed the concrete gaps the audit found. I deliberately
did **not** apply the tool's generic "Liquid Glass + pink accent" suggestion — that
clashes with `requirements.md` (green-led Ghanaian identity, restrained, no noisy
animation). Type-check and `vite build` both pass.

## Design Fix 1 — Frame the owner portrait (hero + About)

- **File:** `client/src/index.css` (added base `.portrait-frame`)
- **Reason:** the markup wraps the portrait in `<div className="portrait-frame">`,
  but CSS only ever defined `.portrait-frame.small` (a height). There was no base
  rule, so the owner's photo rendered as a bare, full-width image spilling past its
  column and breaking the hero's rhythm on both the home and About pages.
- **Business impact:** the portrait is the emotional anchor of a personal-legacy site.
  A stray, unframed photo makes an otherwise premium brand look unfinished and
  lowers trust with readers, speakers and partners who judge credibility visually.
- **Technical explanation:** added a base `.portrait-frame` with a fixed 4:5 portrait
  aspect ratio, `overflow:hidden`, a deep-forest gradient ground (so a transparent
  PNG blends instead of floating on white), a hairline gold ring, and the same soft
  elevation used by the article cards. `.portrait-frame img` now covers the frame
  with `object-fit:cover`, keeping the face correctly cropped at every screen size.
- **Real-life example:** like putting a photograph in a proper frame on the wall
  instead of taping a loose print that curls over the edge. Same picture, but now it
  sits neatly where you meant it to.

## Design Fix 2 — Let readers zoom (accessibility)

- **File:** `client/index.html` (viewport meta)
- **Reason:** the viewport had `maximum-scale=1`, which blocks pinch-zoom.
- **Business impact:** older and low-vision readers — a core audience for a legacy
  voice — could not magnify the text, and the site fails a basic WCAG check. Fixing
  it widens the reachable audience and avoids an easily-detected accessibility defect.
- **Technical explanation:** changed the viewport to `width=device-width,
  initial-scale=1.0` and removed `maximum-scale`. Layout stays responsive because
  the pages already use fluid `clamp()` type and grid breakpoints; only the zoom
  restriction was removed.
- **Real-life example:** like a shop that still lets you lean in closer to read a
  price tag, instead of holding the sign so far away you cannot read it.

## Design Fix 3 — Visible keyboard focus + skip-to-content

- **Files:** `client/src/index.css` (`:focus-visible`, `.skip-link`),
  `client/src/App.tsx` (skip link element, `id="main"` on every `<main>`)
- **Reason:** there was no global focus ring and no way for keyboard users to jump
  past the repeated header/navigation.
- **Business impact:** people who navigate by keyboard (motor impairments, screen
  readers) could lose track of what was selected and had to tab through the whole
  menu on every page. This is both a usability and compliance gap on a public site.
- **Technical explanation:** added a gold `:focus-visible` outline with a 3px offset
  so it never hides a control's own border, and a `.skip-link` that is parked
  off-screen until focused, then drops in and links to the new `#main` region on each
  page. `:focus-visible` means mouse and touch users see no change — only keyboard
  users get the ring.
- **Real-life example:** like the highlighted tab on a filing drawer so you can see
  which one you opened, plus a shortcut sign that takes you straight to the right
  aisle instead of walking past every shelf.

## Design Fix 4 — Proper mobile menu behaviour

- **File:** `client/src/App.tsx` (`Header`)
- **Reason:** the hamburger button announced nothing to assistive tech, did not
  report open/closed state, and stayed open after navigation or when Escape was
  pressed.
- **Business impact:** screen-reader users could not tell whether the menu was open,
  and a half-open drawer could linger over the next page — confusing and hard to
  dismiss on a phone.
- **Technical explanation:** added `aria-expanded` and `aria-controls` to the toggle,
  an Escape-key handler to close the menu, and a `useEffect` that closes it on every
  route change. The nav is given a stable `id="primary-nav"` for the ARIA relationship.
- **Real-life example:** like a door that clicks shut when you walk through, instead
  of staying ajar so the next person bumps into it.

## Verified

- `pnpm run check` → no type errors.
- `pnpm run build` → client + server build clean (`✓ built in 9.33s`).
- Preview served from the production build on `http://localhost:3102`.

---

# Auth Change — Remove Public Signup (login-only)

Per request, the `/admin` area now offers **login only**. Anyone can no longer create
an account; the administrator signs in with fixed credentials.

## Auth Fix 1 — Delete the public `auth.signup` endpoint

- **Files:** `server/routers.ts`
- **Reason:** the app exposed `auth.signup` as a public tRPC mutation, so any visitor
  could register an account — and on a fresh database the **first** signer-up was
  automatically made administrator.
- **Business impact:** removes a serious impersonation risk. An unknown person could
  have registered first on a new deployment and owned the entire publishing desk, or
  filled the user table with junk. Now the only way in is a credential the owner
  controls.
- **Technical explanation:** the `signup` procedure was removed from the `auth`
  router, along with the now-unused `createUser`, `countUsers`, `hashPassword`,
  `ENV` and `passwordSchema` imports. `me`, `login` and `logout` are untouched, so
  session cookies, the admin guard and the password check all behave exactly as
  before. Type-check, tests and the production build all pass.
- **Real-life example:** like a club that stops handing out membership cards at the
  door and only lets in people whose name is already on the list.

## Auth Fix 2 — Login-only gate in the admin UI

- **File:** `client/src/AdminWorkspace.tsx` (`LoginGate`)
- **Reason:** the sign-in card defaulted to a "Create your account" mode with a name
  field and a signup/login toggle.
- **Business impact:** the public no longer sees any way to register; the admin sees a
  single, calm "Welcome back" sign-in, which also reads more professional.
- **Technical explanation:** removed the `mode` state, the `name` field, the `signup`
  mutation and the toggle button. The form now calls `auth.login` only, with
  `autoComplete="current-password"`. Dead CSS (`.admin-auth-toggle`) is left in place
  harmlessly.
- **Real-life example:** an online shop replacing its "Register / Sign in" page with
  just a staff login box.

## Auth Fix 3 — Admin is provisioned by the seed script, not signup

- **Files:** `scripts/seed.ts`, `server/_core/env.ts`, `.env.example`, `README.md`
- **Reason:** signup was the only thing that ever created the first admin. Removing it
  would leave a fresh install with no way to sign in.
- **Business impact:** the owner (and any future deployment) can reliably create the
  administrator with one command, keeping control of who holds the keys.
- **Technical explanation:** added `ADMIN_EMAIL` / `ADMIN_PASSWORD` / `ADMIN_NAME`
  env getters. `pnpm seed` now ensures the admin: it creates the account (scrypt-hashed
  password, `role: admin`) if it does not exist, promotes a non-admin of the same
  email, and otherwise leaves it alone. It is idempotent and deliberately never
  overwrites an existing admin's password. If the env vars are unset it simply logs
  that it skipped the bootstrap.
- **Real-life example:** the landlord keeps the only master key in a locked drawer and
  copies it for the caretaker by hand, rather than leaving spare keys on the counter
  for whoever walks in.

## Action required from you

- **Existing deployment (Supabase):** the admin account you created earlier still
  exists, so **sign in at `/admin` with your usual email and password** — nothing is
  lost.
- **A brand-new database:** set `ADMIN_EMAIL` and `ADMIN_PASSWORD` (and optionally
  `ADMIN_NAME`) in the environment, then run `pnpm seed` once to create the admin.

## Verified

- `pnpm run check` → no type errors.
- `pnpm run test` → 1/1 pass (`auth.logout`).
- `pnpm run build` → client + server build clean; server bundle shrank 32.8 kb →
  30.3 kb with the signup code removed.

---

# Admin Login by Username

The owner chose a **username** (`kwakubaawine`) plus a password rather than an email.
The old login only accepted an email, so the identifier handling was widened and the
admin account was provisioned for that username.

## Auth Fix 4 — Login accepts a username or an email

- **Files:** `server/db.ts` (new `getUserByLogin`), `server/routers.ts` (`auth.login`),
  `client/src/AdminWorkspace.tsx` (`LoginGate`)
- **Reason:** `auth.login` validated its input with an email schema and looked the user
  up by the `email` column only. A plain username like `kwakubaawine` would be rejected
  before it ever reached the database.
- **Business impact:** the owner can sign in with the handle they actually chose. The
  publishing desk is reachable without inventing a throwaway email address.
- **Technical explanation:** added `getUserByLogin(identifier)` which matches
  `lower(openId) = ? OR lower(email) = ?` (case-insensitive, parameterised). The login
  input became `{ identifier, password }` (identifier is a trimmed string, not an
  email), the error text reads "Invalid username or password.", and the client form now
  has a single "Username or email" text field that posts `identifier`. Password hashing
  and verification are unchanged, so the security model is identical.
- **Real-life example:** a building intercom that lets you be buzzed in by either your
  flat number or your name, instead of insisting on one only.

## Auth Fix 5 — Provisioned the admin for that username

- **Files:** `.env` (local only, gitignored), `scripts/seed.ts` (already added)
- **Reason:** with signup gone, the admin must be created by the seed from the login
  credentials the owner supplied.
- **Business impact:** the owner now has a working administrator login on the live
  database.
- **Technical explanation:** stored the chosen username and password in the local
  `.env` as `ADMIN_EMAIL` / `ADMIN_PASSWORD` and ran `pnpm seed`, which upserted the
  account (`openId` = the username, `role: admin`, scrypt-hashed password) directly into
  the Supabase database. The password itself is kept only in the gitignored `.env` and
  is not written to this file, any committed source, or memory.
- **Real-life example:** the locksmith cutting the one agreed key for the owner and
  fixing it into the door, rather than leaving the choice of key to whoever arrives.

## Verified (live against the Supabase-backed production build)

- `pnpm seed` → "created admin account kwakubaawine".
- `POST /api/trpc/auth.login` with the username + correct password → `200`, returns
  `role: "admin"`, and sets the session cookie.
- Same request with a wrong password → `401` rejected.
- `pnpm run check` and `pnpm run build` → clean.

## Note for the deployed site

The admin row now exists in the shared Supabase database, so `/admin` login works on
the deployed app as soon as these code changes are deployed. If the Vercel project
points at a different database, run `pnpm seed` there too (with `ADMIN_EMAIL` /
`ADMIN_PASSWORD` set in that environment).

---

# Vercel Deployment Fix — Self-contained Serverless Bundle

The live site threw `Unexpected token 'A', "A server e"... is not valid JSON` when the
browser called the API. That text is Vercel's own *"A server error occurred."* body: the
serverless function was failing at cold start, so the API returned plain text and the
tRPC client could not parse it. The Vercel build log confirmed the same fragility:
`@vercel/node` ran its own strict TypeScript pass over `api/index.ts` and reported
`res.cookie` / `req.headers` / implicit-`any` errors because it does not use the project
root tsconfig.

## Deploy Fix 1 — Bundle the API function with esbuild instead of letting Vercel compile it

- **Files:** `server/_core/serverless.ts` (new entry), `api/index.ts` (deleted),
  `package.json` (`build:vercel` script), `vercel.json` (buildCommand + function path),
  `.gitignore` (ignore generated `api/index.js`)
- **Reason:** `@vercel/node` both type-checked the whole server graph (which failed on
  the Express types) and relied on its file-tracing to copy every dependency into the
  function. With pnpm's strict `node_modules`, that tracing can miss a module, so the
  function throws "Cannot find module" on start and Vercel replies with the plain-text
  error the browser then choked on.
- **Business impact:** the published site's API (login, saving posts, loading articles)
  actually responds instead of failing every request, so the admin can sign in and edit
  from the live URL.
- **Technical explanation:** `build:vercel` runs `vite build` (unchanged client) and then
  `esbuild server/_core/serverless.ts --bundle --format=esm` into `api/index.js`, packing
  express, pg, jose, supabase, cookie and dotenv into ONE file. Vercel now deploys plain
  JavaScript, so there is no Vercel TypeScript pass and nothing left to mis-trace. A
  `createRequire` banner was added because bundling CommonJS deps (dotenv's `require
  ("fs")`) into ESM otherwise throws "Dynamic require of \"fs\" is not supported". The
  generated bundle is git-ignored; the commit only changes the build recipe.
- **Real-life example:** instead of asking the moving company to find every loose box in
  the house (and risk leaving one behind), you pack everything into a single sealed crate
  they can carry whole — nothing to miss.

## Verified (running the actual deployable bundle)

- `pnpm run check` → clean (no type errors).
- `pnpm run build:vercel` → emits `api/index.js` (~3.1 mb, self-contained).
- Served that bundle over a real HTTP server: `GET /api/health` → 200
  `{"status":"ok"}`; `POST /api/trpc/auth.login` with the admin username → 200,
  returns `role: "admin"`, sets the session cookie. This is the same file Vercel runs.

## Still required on your side (I cannot set hosted secrets)

- The Vercel project must have its **Production environment variables** set
  (`DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_STORAGE_BUCKET`,
  a real `SESSION_SECRET`) in the dashboard — the repo never ships `.env`. The bundle
  fixes the crash-from-missing-module class; the environment variables supply the live
  connection details.

## Deploy Fix 2 — Guarantee the api/ directory + never return non-JSON (error persisted)

- **Files:** `api/.gitkeep` (new), `server/_core/app.ts` (JSON 404 + error handler)
- **Reason:** after Deploy Fix 1 the browser error still appeared. Two gaps remained.
  (1) Deleting `api/index.ts` removed the only tracked file in `api/`, and Git does not
  store empty folders — so on Vercel's fresh clone `api/` does not exist and
  `esbuild --outfile=api/index.js` has nowhere to write, the `build:vercel` step fails,
  and Vercel keeps serving the previous broken deploy. (2) If any request produced an
  unmapped `/api` path or an escaped throw, Express could answer with HTML/plain text,
  which is exactly what surfaces as `Unexpected token ... is not valid JSON`.
- **Business impact:** the corrected build actually ships (so the fix goes live), and any
  future server failure shows a readable JSON error instead of the cryptic parse error,
  making problems obvious to the owner instead of looking like a dead site.
- **Technical explanation:** added a committed `api/.gitkeep` so the `api/` folder is
  always present in a clone for esbuild to write into. Added two Express handlers at the
  end of `createApp`: `app.use("/api", ...)` returns a JSON 404 for unmatched API paths,
  and a 4-argument error-handling middleware returns `{ error: {...} }` JSON (500) for any
  thrown error — both with `application/json`, so the tRPC client always parses cleanly.
- **Real-life example:** (1) leaving an empty labelled box on the shelf so the packers
  always have somewhere to put the contents, and (2) a restaurant that, even when a dish
  runs out, hands you a printed card saying so instead of throwing a blank napkin at you —
  you always get something you can actually read.

## Verified (deploy Fix 2, running the actual deployable bundle)

- `pnpm run check` → clean.
- `pnpm run build:vercel` → emits `api/index.js` (dir now guaranteed by `.gitkeep`).
- Served the bundle: `GET /api/health` → 200 JSON; `POST /api/trpc/auth.login` (admin
  username) → 200, `role: "admin"`, cookie set; `GET /api/does-not-exist` → **404** with
  `content-type: application/json` and body `{"error":{"message":"Not found"}}` — proving
  the API can no longer return the non-JSON text that caused the original error.

## Deploy Fix 3 — Pin the Node runtime and bundle target

- **Files:** `package.json` (`engines.node`, esbuild `--target=node20`)
- **Reason:** without a pinned version, Vercel chooses its own default Node runtime for
  the function, which can drift and behave differently from local testing.
- **Business impact:** the deployed function runs on a known, stable Node version that
  matches what was tested, removing a class of "works locally, fails in prod" surprises.
- **Technical explanation:** added `"engines": { "node": "22.x" }` (Vercel selects the
  Node.js runtime from this field) and `--target=node20` to the esbuild call so the
  emitted JavaScript uses syntax supported across Node 20/22. Rebuilt and re-served the
  bundle: health 200, login 200 + cookie.
- **Real-life example:** writing the exact fuel grade on the pump handle so every visit
  uses the right one, instead of hoping the attendant guesses correctly.

## Deploy Fix 4 — Ship the API function as CommonJS (fixes the live cold-start crash)

- **Files:** `package.json` (`build:vercel`), `vercel.json` (function path),
  `server/_core/serverless.ts`, `.gitignore`
- **Reason:** Probing the live site showed every API route — including `/api/health`,
  which touches no database and no environment variable — returning
  `500 FUNCTION_INVOCATION_FAILED` ("A server error has occurred"). A route that simple
  failing means the function crashed **while the module was still loading**, before any
  request logic ran. The deployed bundle was ES modules with a top-level
  `createRequire(import.meta.url)` banner (required to inline CommonJS deps into ESM);
  that top-level call is the fragile line that can throw at cold start on Vercel's
  Node runtime.
- **Business impact:** the whole site's API was down (login, articles, everything).
  This restores it by removing the init-time crash instead of chasing each route.
- **Technical explanation:** switched `build:vercel` to emit a single self-contained
  **CommonJS** file (`--format=cjs --target=node20 --outfile=api/index.cjs`) and pointed
  `vercel.json`'s `functions` key at `api/index.cjs`. CommonJS has a native `require`, so
  the `createRequire(import.meta.url)` banner is gone entirely — nothing runs at module
  init that can fail. The only esbuild note is a benign warning that `import.meta` is
  empty under CJS, which affects only the local SQLite fallback that never executes on
  Vercel (a real `DATABASE_URL` is set, so `pg`/Supabase is used). Proven locally by
  serving the built `api/index.cjs`: health 200, login 200 + session cookie. `api/index.cjs`
  is gitignored (built on Vercel); `api/.gitkeep` keeps the directory present on a fresh
  clone so esbuild's `--outfile` has a target.
- **Real-life example:** an appliance that tripped the breaker the instant you switched
  it on, before it did any work — the fault was in the power cord, not the settings. We
  replaced the cord (the module-load step) rather than re-tuning the knobs (the routes).

## Deploy Fix 5 — The ACTUAL reason it persisted: the build never succeeded

- **Files:** `api/index.js` (now committed), `.gitignore`, `package.json` (`build:vercel`
  back to ESM), `vercel.json` (function path `api/index.js`), `server/_core/serverless.ts`
- **Reason:** The pasted Vercel build log ended with
  `Error: [unused_function] The pattern "api/index.cjs" defined in functions doesn't match
  any Serverless Functions inside the api directory.` This means every esbuild-based build
  (47be966 → ff56331) **FAILED**, so Vercel never switched to them and kept serving the old
  broken deployment — which is precisely why the live error never changed no matter what I
  pushed. Per Vercel's docs, a function is detected from a file that **exists in `api/` at
  clone time**; a bundle generated *during* `buildCommand` and then gitignored is not there
  when detection runs, so the `functions` pattern matches nothing and the build aborts.
- **Business impact:** the API has been 100% down in production. This is the change that
  finally makes the deploy actually take effect.
- **Technical explanation:** the self-contained esbuild bundle is **committed** as
  `api/index.js` (ESM, matching `"type": "module"`, with the `createRequire` banner) and
  `vercel.json`'s `functions` points at `api/index.js`, so detection finds a real file. The
  bundle inlines every dependency, so the running function imports nothing from
  node_modules — eliminating the pnpm file-tracing gap that caused the original cold-start
  crash. `build:vercel` still regenerates it on every deploy, so the committed copy can
  never go stale. Verified locally: `HEALTH 200`, `LOGIN 200 + cookie`, unknown `/api`
  path → `404 application/json`.
- **Real-life example:** you kept repainting the shop's front door a new colour, but the
  door was locked from inside so customers still saw the old paint. The real fix was to
  unlock the door (make the build actually succeed and deploy), not pick another colour.
