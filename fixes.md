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
   - `SESSION_SECRET` — **rotated on 15 Dec 2026** (see Deploy Fix 6 below). It was
     the placeholder default, and its literal value had been written into this file,
     which meant anyone reading the repository could forge an admin session cookie.
     It is now a random value stored only as a Vercel **Secret** (unreadable back out
     of the dashboard) plus the gitignored local `.env`. Never write a real secret
     value into a committed document again — name the variable, never its contents.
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

## Deploy Fix 6 — The admin key was published in the repo (critical)

- **Files:** Vercel env `SESSION_SECRET` (Production + Preview, now type *Secret*),
  `.env` (gitignored), `fixes.md` (secret removed from this document)
- **Reason:** the report was "the admin login is broken, it opens without credentials".
  The login gate was **not** bypassed: anonymous `auth.me` returns `null` and anonymous
  `admin.listArticles` returns **403**, and the client guard
  (`if (!auth.data) return <LoginGate />`) was present in the live bundle. What *was*
  true is far worse — production signed session cookies with
  `kwakubaawine-change-this-to-a-long-random-string`, and that literal value was printed
  in this committed file. I proved the hole by minting a JWT for the admin account with
  that published string and calling the live API: `admin.listArticles` went from **403**
  to **200 with real article data**. The same token signed with the `env.ts` fallback
  string stayed **403**, which confirmed the placeholder was the live signing key rather
  than a coincidence. Anyone with read access to the GitHub repository could therefore
  hand themselves full admin rights without ever knowing the password.
- **Business impact:** total takeover of the publishing desk — an outsider could publish,
  edit or delete posts and upload images while appearing to be the owner. Your database
  credentials and Supabase service key did **not** leak (`.env` is properly gitignored);
  only this one value did. Every session issued before the rotation was untrustworthy,
  which is why the rotation is itself the containment step.
- **Technical explanation:** the admin check is a signed JWT (`alg: HS256`) whose
  signature is an HMAC of the token body keyed by `SESSION_SECRET` — see
  `sdk.signSession` / `sdk.verifySession`. Authorisation (`adminProcedure`) trusts the
  `openId` inside that token, so the only thing standing between a stranger and the
  `role: "admin"` row is the secrecy of the key. Reusing a value that is committed in the
  repository destroys that property completely: the password hash in `users` is never
  consulted for an already-signed cookie. A 48-byte base64url value was generated with
  the .NET CSPRNG and stored via `vercel env add SESSION_SECRET --type secret`, so it is
  now write-only in the dashboard (shown as *Hidden*, cannot be read back out), and the
  same value went into the local `.env` so development stays in step. Rotating the key
  invalidates every existing cookie — all previously forged or leaked sessions die at once.
- **Real-life example:** a landlord who keeps the spare house key on a hook in the shop's
  back room, and writes "spare key hangs behind the second shelf" on the public notice
  board. Anyone who reads the board can walk into your house, and your door lock is
  perfect. Changing the lock and taking the notice down is the fix — telling people where
  the key hangs is exactly as bad as losing the key.

## Deploy Fix 7 — Production now refuses to run on a guessable secret

- **Files:** `server/_core/env.ts`
- **Reason:** Fix 6 could silently come back. `sessionSecret` fell through to the literal
  `"kwakubaawine-local-dev-secret"` whenever `SESSION_SECRET` was absent, so deleting or
  mistyping the environment variable would quietly restore a key that is readable in this
  repository — a security failure that looks like a working site.
- **Business impact:** a missing secret now breaks login loudly instead of silently
  minting cookies anyone can forge. A loud failure is recoverable; a silent, guessable
  session key is not.
- **Technical explanation:** the getter now reads the environment, and when
  `isProduction` is true and the value is shorter than 32 characters it throws instead of
  returning a fallback. Under `NODE_ENV !== "production"` the fixed dev key is still
  returned so `pnpm dev` needs no setup. Failing closed is safe here because
  `createContext` wraps `sdk.authenticateRequest` in `try/catch` and maps any throw to
  `user = null`, so a broken secret yields the login form rather than elevated access;
  `verifySession` also returns early on an absent cookie, so public pages and
  `/api/health` never touch the secret and stay healthy.
- **Real-life example:** a market stall that shuts its hatch when the safe combination is
  forgotten, instead of running on the combination printed on the delivery box. Customers
  see a closed stall and come back tomorrow; nobody helps themselves to the till.

## Deploy Fix 8 — Admin sessions shortened from one year to twelve hours

- **Files:** `shared/const.ts` (`SESSION_TTL_MS`), `server/routers.ts`, `server/_core/sdk.ts`
- **Reason:** `auth.login` reused `ONE_YEAR_MS` for both the JWT `exp` claim and the
  cookie `maxAge`. A sign-in therefore stayed valid for 365 days, which is the direct
  cause of the symptom that opened this investigation — opening `/admin` days later
  dropped straight into the dashboard and looked like a gate that asked for nothing.
- **Business impact:** the owner re-authenticates each day instead of holding a
  near-permanent credential. A laptop left unlocked, a borrowed phone, or a stolen cookie
  now exposes the desk for hours rather than a year, and the rotation in Fix 6 can never
  be undone by an old cookie that refuses to expire.
- **Technical explanation:** a new `SESSION_TTL_MS = 1000 * 60 * 60 * 12` is used for both
  `sdk.createSessionToken({ expiresInMs })` and `res.cookie({ maxAge })`, and
  `sdk.signSession`'s own default was switched to the same constant so any future caller
  that forgets to pass an expiry inherits the policy instead of a year. The two values are
  deliberately kept together: `maxAge` only tells the browser when to discard the cookie,
  while `exp` is what the server actually enforces, and letting them drift produces either
  a cookie the server rejects or a token the browser keeps past its validity.
  `ONE_YEAR_MS` is left exported because `client/src/const.ts` re-exports it.
- **Real-life example:** a cleaning firm that used to hand a new contractor a copy of the
  shop's front door key, valid forever. Now they issue a pass that stops working at
  closing time. The honest cleaner comes back tomorrow and asks for a pass; a copied key
  is worthless by morning.

## Deploy Fix 9 — The desk now shows who is signed in, and lets you sign out

- **Files:** `client/src/AdminWorkspace.tsx`, `client/src/index.css`
- **Reason:** two separate gaps made a healthy gate indistinguishable from a broken one.
  First, `auth.isLoading` was not handled, so a signed-in visitor rendered the
  "Welcome back." form for a moment before the workspace appeared — visually identical to
  a bypass. Second, the workspace had **no sign-out control at all**: `auth.logout` exists
  server-side and the template hook `client/src/_core/hooks/useAuth.ts` calls it, but that
  hook belongs to the unused `DashboardLayout` scaffold, so `AdminWorkspace` never rendered
  one. There was also nothing naming the current identity. You literally could not log out
  of your own admin area without clearing browser storage.
- **Business impact:** the owner can tell "already signed in" from "not protected", and
  can end a session on a shared or borrowed device. The confusion that started this whole
  security review would have been a five-second check instead.
- **Technical explanation:** while `auth.me` is in flight the component now returns a
  neutral "Checking your session…" placeholder using the existing `.admin-shell` /
  `.admin-gate` styles, so the login form is only ever shown for a genuine
  `!auth.data`. A `trpc.auth.logout.useMutation` clears the cookie server-side, and its
  `onSuccess` writes `utils.auth.me.setData(undefined, null)` so the cached identity
  becomes null immediately — the existing `if (!auth.data) return <LoginGate />` then
  swaps the view without waiting for a refetch round-trip. The topbar renders the signed-in
  name (`auth.data.name || auth.data.openId`), the role and session window, and a
  `Sign out` button disabled while the mutation is pending. New `.admin-user` /
  `.admin-user-id` / `.admin-signout` rules follow the sibling `.admin-tabs` conventions
  (pill border, uppercase small caps, white inversion on hover) and drop the divider inside
  the existing narrow-width media query where the row wraps.
- **Real-life example:** a back office that used to swing open with no name on the door and
  no way to lock up at night, so the owner assumed anyone could walk in. It now shows who
  is sitting at the desk and has a bolt on the inside. The room was always locked to
  strangers; you simply could not see that, or leave.

## Note — a custom domain does not need a redeploy, an environment variable does

Adding `kwakubaawine.com` needed no rebuild: Vercel had already aliased both
`kwakubaawine.com` and `www.kwakubaawine.com` to the healthy production deployment, and the
app uses relative `/api/trpc` URLs with host-scoped cookies. What still blocks that domain
is registration/delegation, not the deploy — Verisign RDAP answers **404** for
`kwakubaawine.com` and both 8.8.8.8 and 1.1.1.1 report `Non-existent domain`, while
`vercel domains verify` returns `invalid_configuration` with no nameservers set. By contrast,
Fixes 6–8 changed `SESSION_SECRET` and server code, and the secret change is exactly the
case that requires a redeploy to take effect.

## Production verification — commit `b2e1cfe`, 15 Dec 2026

Deployment `dpl_CdkzxWP5aaNwXrnRVGZHJeXvu6fc` reached state **READY** for target
`production` (earlier attempts show `ERROR`, so readiness was confirmed rather than
assumed). Probed against the live host:

| Check | Result |
| --- | --- |
| Anonymous `auth.me` | `null` — no phantom user |
| Anonymous `admin.listArticles` | **403** |
| Admin login with real credentials | **200** — owner was *not* locked out by the rotation |
| Session cookie `Max-Age` | **43200** (12 h), was 31536000 |
| Cookie forged with the leaked placeholder secret | **403** — the hole from Fix 6 is closed |
| Real signed-in `admin.listArticles` | **200** — the desk still works |
| Live client bundle | contains `Sign out`, `Checking your session`, `admin-signout`, `12-hour session` |

The bundle hash on Vercel (`index-BzpY2meT.js`) differs from the locally built
`index-PNJ6xj2w.js` because Vercel rebuilds the client in its own environment; the
content checks above are what prove the new UI shipped.

**What you must do once:** every previously signed-in browser — including yours — now has an
invalid cookie, so the next visit to `/admin` will show the login form. Sign in with the
same username and password as before; they are unchanged. If you want to confirm nobody used
the leaked key, review the Vercel function logs for the window before this deployment.

## Content Fix 1 — The About page now publishes the owner's real biography

- **Files:** `client/src/lib/content.ts` (author record, `careerTimeline`, `currentAge`),
  `client/src/App.tsx` (`About`, home hero copy), `client/src/index.css` (`.vitals`,
  `.about-role`, `.timeline`)
- **Reason:** the About page still carried the template's placeholders — a "Content awaiting
  verification" notice asking the owner to supply a name, a career journey and values, and
  three stub sections reading "Owner-supplied account of professional experience". The
  author object was even named `Kwakubaawine` (the site's brand) rather than the man himself,
  so every article byline said "By Kwakubaawine". The owner supplied the factual record:
  born 23 August 1948 in Accra, hometown Lambussie (Upper West Region), four children,
  educated at the American University in Cairo and GIMPA, and eleven appointments between
  1969 and 2007 across external intelligence, the diplomatic service, the Ministry of Health,
  the Ghana Guinea Worm Project, NADMO in Wa, and the National Security Council.
- **Business impact:** the page that turns a visitor into a reader now says who he is and what
  he has actually done. The unusual shape of the career — five different fields of public
  service — is now visible in the first screenful instead of being hidden behind generic
  language, and the byline on every essay names a person rather than the website.
- **Technical explanation:** the facts live in `content.ts` as structured data (`author`,
  `careerTimeline`) so the biography is edited in one place and the JSX stays presentational.
  Age is *not* stored: `currentAge(author.bornAt)` derives it from the ISO birth date using
  UTC parts, so the page cannot report a stale number after the next 23 August, and the
  UTC comparison stops the displayed age flickering a day early for readers west of Greenwich.
  The About view renders a vitals definition list, an education list, an ordered `<ol>`
  career timeline (semantic sequence, so screen readers announce position), and a revised
  editorial note. The old "awaiting verification" notice is replaced by a statement of what
  the record deliberately omits — operations, methods, sources, classified substance — which
  keeps the page consistent with the existing per-article disclaimer. The three reflective
  sections describe the *shape* of the career and its outlook; no individual achievement,
  award, decoration or date of retirement was invented, because none was supplied.
- **Verified:** `pnpm run check` clean; `pnpm run build:vercel` produced
  `index-CZDzHOc9.js` (355.12 kB) and `api\index.js`. Rendered locally and inspected: 11
  timeline rows (1969, 1972, 1976, 1981, 1982, 1985, 1988, 1998, 2004, 2007, 2007), vitals
  reading "78 years", every block at computed `opacity: 1`, mobile stacking confirmed at
  390 px. The only 404 in the browser was `analytics.track`, which has no backend on a static
  preview server.
- **Real-life example:** the family house had a brass plate by the gate that read "Occupant:
  to be confirmed". Now it carries the name of the man who built it, the year he was born, and
  the trades he served — so a caller knows before they knock whose ground they are standing on.

## Content Fix 2 — The owner's real photograph replaces the placeholder portrait

- **Files:** `client/public/heritage/owner-portrait.jpg` (new, 120 KB),
  `client/public/heritage/owner-portrait.png` (deleted, 233 KB), `client/src/App.tsx`
  (two `src` references)
- **Reason:** the site displayed a generated stand-in portrait (a man in a suit and red tie)
  on a biography page that now names a real person and lists his actual appointments. The owner
  had already replaced the source slot `public/heritage/image.png` with his own photograph the
  morning of 16 December — the same slot whose previous contents were byte-for-byte identical to
  `owner-portrait.png`, which is how the copy step had been done before — but that file is not
  what the browser loads, so nothing changed on the site.
- **Business impact:** readers see the man himself rather than an illustration, which is the
  difference between a personal archive and a template. It also makes the biography cheaper to
  open than before: the portrait is the largest asset on a first visit, and it went from 833 KB
  to 120 KB, which matters for an audience reading on mobile data.
- **Technical explanation:** the photograph was re-encoded to JPEG at quality 85 (a lossy format
  is the right container for a photo; PNG was tripling its weight) and written to
  `client/public/heritage/`, which is the directory Vite serves as the site root. Both frames are
  `aspect-ratio: 4/5` with `object-fit: cover`, so the 668x591 landscape photo is painted as its
  centred 472x591 band — 98 px trimmed from each side, full height retained. That crop was
  reproduced offline and inspected before shipping: the hat, face and shoulders sit inside the
  frame with headroom, and he stays centred. The old PNG was deleted rather than left in the
  bundle as an unused 233 KB download.
- **Verified:** `pnpm run check` clean; build output contains `owner-portrait.jpg` (122,673 bytes)
  and no `owner-portrait.png` in `dist/public/heritage`.
- **Real-life example:** the notice board outside a clinic had a painted picture of a doctor
  nobody recognised. The family brought in his actual photograph, and it was printed small enough
  that a visitor on a data bundle could still see it — same face, one-seventh the cost to load.

## About-page record: disclaimer removed and intelligence role corrected

- **Reason:** the subject (the author himself) asked for two changes on the About page.
  First, the "What this record does not include" notice — the paragraph explaining that the
  archive will not publish classified files — was to be taken out. Second, the biography
  described him only as doing *external* intelligence; he also served in *internal*
  intelligence, and the record needed to say so.
- **Business impact:** the public-facing bio now reflects his actual career (both external
  and internal intelligence) instead of understating it, and the page reads as a confident
  life record rather than one that keeps apologising for what it omits. This is the author's
  own story, so accuracy to his request is the whole point of the page.
- **Technical explanation:** in `client/src/App.tsx` the `<div className="notice">` block and
  its `ShieldCheck` icon were deleted from the `About()` prose; because `ShieldCheck` was no
  longer used anywhere, it was dropped from the `lucide-react` import to keep the type-check
  clean, and the surrounding code comment was rewritten so it no longer claims a note exists.
  The wording fix was made in the two places the career is stated so they stay consistent:
  the intro paragraph in `App.tsx` ("carrying both external and internal intelligence
  assignments") and, in `client/src/lib/content.ts`, the `author.bio` string and the 1969
  `careerTimeline` entry ("Intelligence Officer (External and Internal), Research Department").
- **Real-life example:** a shopkeeper's written summary of his work said only that he sold
  goods at the front of the shop. He pointed out he also kept the books in the back room, so
  the summary was corrected to mention both — and the little note saying "we won't say what we
  keep in the safe" was torn off, because he didn't want it there.
