import { createApp } from "./app";

// Vercel serverless entry point. All /api/* requests are rewritten here by
// vercel.json; Express still sees the original path, so /api/trpc and
// /api/health keep working unchanged.
//
// This TS file is only a source; the deploy runs the esbuild-bundled
// `api/index.cjs` produced by `pnpm run build:vercel` (see package.json).
// Bundling every dependency into that single JS file is deliberate: it stops
// `@vercel/node` from running its own strict TypeScript pass over the whole
// server graph (which failed to resolve the Express request/response types) and
// removes the runtime "Cannot find module" class of crash that pnpm's strict
// node_modules + Vercel file-tracing can produce on cold start.
//
// The bundle is emitted as CommonJS (--format=cjs) rather than ESM on purpose:
// a CJS function has a native `require`, so it needs no top-level
// `createRequire(import.meta.url)` banner. That banner was the ESM entry's most
// fragile line — it runs while the module is still evaluating, so any runtime
// quirk around `import.meta.url` would crash every request (even /api/health)
// at cold start before a single route executes. CJS avoids that whole class.
const app = createApp();

export default app;
