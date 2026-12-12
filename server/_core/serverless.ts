import { createApp } from "./app";

// Vercel serverless entry point. All /api/* requests are rewritten here by
// vercel.json; Express still sees the original path, so /api/trpc and
// /api/health keep working unchanged.
//
// This TS file is the source that `pnpm run build:vercel` esbuild-bundles into the
// committed, self-contained `api/index.js` that Vercel runs as the single serverless
// function (see vercel.json `functions`).
//
// Why a pre-bundled file instead of letting `@vercel/node` compile this folder:
// (1) `@vercel/node` runs its own strict TypeScript pass over the whole server graph
//     and mis-resolves the Express request/response types; and (2) its file-tracing,
//     combined with pnpm's symlinked node_modules, can omit a transitive module and
//     throw "Cannot find module" on cold start. esbuild inlines every dependency, so
//     the deployed function imports nothing from node_modules (only Node builtins and
//     the optional pg-native stay external) — there is nothing left to mis-trace.
//
// Why ESM (--format=esm): package.json has "type": "module", so a committed .js file is
// loaded as an ES module. CommonJS deps bundled into ESM need `require`, supplied by the
// createRequire banner in the build script (import.meta.url is valid in a real .js ESM
// file). The bundle is COMMITTED (not gitignored) because Vercel only detects a function
// from a file present in api/ at clone time — a build-generated gitignored file yields
// the [unused_function] build error. build:vercel regenerates it on every deploy.
const app = createApp();

export default app;
