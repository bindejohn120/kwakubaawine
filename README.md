# Kwakubaawine — Personal Legacy & Public Influence

A standalone full-stack app — React 19 + Vite (client), Express + tRPC (server),
and a database. Runs on local SQLite out of the box, or on Supabase Postgres
(set `DATABASE_URL`) for production. Deploys to Vercel.

## Requirements

- Node.js 24+ (uses the built-in `node:sqlite` module)
- pnpm via Corepack — or just use `npm`, which is always available.

## Getting started

```bash
corepack pnpm install   # install dependencies (or: npm install)
corepack pnpm seed      # create the database and add the sample articles
corepack pnpm dev       # start the dev server (http://localhost:3000)
```

`pnpm` is only on your PATH after `corepack enable`. If you haven't run that,
prefix the scripts with `corepack`, or use the equivalent `npm run <script>`.

Open http://localhost:3000 and visit `/admin` to sign in. Public signup is
disabled — the administrator account is created by `pnpm seed` from the
`ADMIN_EMAIL` / `ADMIN_PASSWORD` you set before running it.

## Scripts

Every script works with `npm run <script>`, `corepack pnpm <script>`, or `pnpm <script>`
(once enabled).

- `dev`: development server; honors `PORT` (default 3000).
- `build` / `start`: build, then serve `dist/index.js` and `dist/public/`.
- `seed`: insert the sample articles (idempotent).
- `check`: TypeScript type check.
- `test`: run the test suite.

## How it works

- **Database**: local SQLite at `.data/app.db` by default, or Postgres (Supabase)
  when `DATABASE_URL` is set. The same SQL runs on both; there is no ORM.
- **Auth**: email + password, stored with salted `scrypt` hashes. Sessions
  are HTTP-only cookies signed with `SESSION_SECRET`.
- **Uploads**: article cover images go to Supabase Storage when configured,
  otherwise to the local `uploads/` directory (served from `/uploads/*`).
- **Sample content**: `pnpm seed` copies the articles from
  `client/src/lib/content.ts` into the database.

## Environment variables

| Variable        | Purpose                                        | Default                     |
| --------------- | ---------------------------------------------- | --------------------------- |
| `PORT`          | HTTP port                                      | `3000`                      |
| `DATABASE_FILE` | Path to the SQLite file                        | `.data/app.db`              |
| `UPLOAD_DIR`    | Directory for uploaded images                  | `uploads/`                  |
| `SESSION_SECRET`| Secret used to sign session cookies            | local dev default           |
| `OWNER_EMAIL`   | Email that is always granted the admin role    | — (no public signup) |
| `ADMIN_EMAIL`   | Administrator email created by `pnpm seed`      | — (required to bootstrap admin) |
| `ADMIN_PASSWORD`| Administrator password created by `pnpm seed`   | — (required to bootstrap admin) |
| `ADMIN_NAME`    | Display name for the seeded admin account       | `Administrator`      |
| `DATABASE_URL`  | Postgres connection string (Supabase). When set, Postgres is used instead of SQLite. | local SQLite (`.data/app.db`) |
| `SUPABASE_URL`  | Supabase project URL, for Storage uploads      | local `uploads/`            |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase service-role key (server-side only) | —      |
| `SUPABASE_STORAGE_BUCKET` | Public Storage bucket for article images | `article-images`   |

## Deploying to Vercel with Supabase

The app runs on two interchangeable databases. With no `DATABASE_URL` it uses a
local SQLite file; set `DATABASE_URL` and it uses Postgres (Supabase). Uploaded
images go to Supabase Storage when configured, and to local `uploads/` otherwise.

1. **Create a Supabase project**, then copy the **pooled** connection string
   (Project Settings → Database → Connection string; the host contains
   `-pooler`) and replace the `[YOUR-PASSWORD]` placeholder. Set it as
   `DATABASE_URL`.
2. **Create the schema**: run `supabase/migrations/init.sql` in the Supabase SQL
   editor (Database → SQL Editor).
3. **Storage**: create a public bucket named `article-images` (Storage → New
   bucket → Public), then set `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and
   `SUPABASE_STORAGE_BUCKET`.
4. **Import the repo into Vercel**. The included `vercel.json` builds the Vite
   client and deploys `api/index.ts` as the Express/tRPC function at `/api/*`.
5. **Add Environment Variables** in Vercel: `DATABASE_URL`, `SESSION_SECRET`,
   `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_STORAGE_BUCKET`, and
   optionally `OWNER_EMAIL`. Deploy.

Local commands work unchanged; export the same variables (see `.env.example`) to
test against Supabase before deploying.
