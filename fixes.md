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
