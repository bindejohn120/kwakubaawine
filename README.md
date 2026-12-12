# Kwakubaawine — Personal Legacy & Public Influence

A standalone full-stack app — React 19 + Vite (client), Express + tRPC (server),
and a local SQLite database. No external platform or services are required.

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

Open http://localhost:3000 and visit `/admin` to sign up. The first account
created becomes the admin.

## Scripts

Every script works with `npm run <script>`, `corepack pnpm <script>`, or `pnpm <script>`
(once enabled).

- `dev`: development server; honors `PORT` (default 3000).
- `build` / `start`: build, then serve `dist/index.js` and `dist/public/`.
- `seed`: insert the sample articles (idempotent).
- `check`: TypeScript type check.
- `test`: run the test suite.

## How it works

- **Database**: a local SQLite file at `.data/app.db`, created automatically on
  first use. Tables are migrated on startup.
- **Auth**: email + password, stored locally with salted `scrypt` hashes. Sessions
  are HTTP-only cookies signed with `SESSION_SECRET`.
- **Uploads**: article cover images are written to the local `uploads/` directory
  and served from `/uploads/*`.
- **Sample content**: `pnpm seed` copies the articles from
  `client/src/lib/content.ts` into the database.

## Environment variables (all optional)

| Variable        | Purpose                                        | Default                     |
| --------------- | ---------------------------------------------- | --------------------------- |
| `PORT`          | HTTP port                                      | `3000`                      |
| `DATABASE_FILE` | Path to the SQLite file                        | `.data/app.db`              |
| `UPLOAD_DIR`    | Directory for uploaded images                  | `uploads/`                  |
| `SESSION_SECRET`| Secret used to sign session cookies            | local dev default           |
| `OWNER_EMAIL`   | Email that is always granted the admin role    | first user becomes admin    |
