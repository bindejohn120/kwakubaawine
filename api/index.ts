import { createApp } from "../server/_core/app";

// Vercel serverless entry point. All /api/* requests are rewritten here by
// vercel.json; Express still sees the original path, so /api/trpc and
// /api/health keep working unchanged.
const app = createApp();

export default app;
