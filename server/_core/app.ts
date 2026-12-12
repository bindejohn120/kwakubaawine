import "dotenv/config";
import express from "express";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { appRouter } from "../routers";
import { createContext } from "./context";
import { getUploadDir } from "../storage";

/**
 * Build the Express application (shared by the local server and the Vercel
 * serverless function). Vite middleware / static serving is added separately
 * by the caller so this stays environment-agnostic.
 */
export function createApp() {
  const app = express();
  // Larger body limit for base64 image uploads.
  app.use(express.json({ limit: "50mb" }));
  app.use(express.urlencoded({ limit: "50mb", extended: true }));
  app.get("/api/health", (_req, res) => res.json({ status: "ok" }));
  // Local uploads fallback (only used when Supabase Storage is not configured).
  app.use("/uploads", express.static(getUploadDir()));
  // tRPC API.
  app.use(
    "/api/trpc",
    createExpressMiddleware({
      router: appRouter,
      createContext,
    })
  );
  // Safety net: tRPC already answers known routes with JSON, but any unmapped
  // /api path must still return JSON (never Vercel/Express HTML or a plain-text
  // 500), otherwise the browser's tRPC client fails to parse it and shows the
  // misleading "Unexpected token ... is not valid JSON" instead of a real message.
  app.use("/api", (_req: express.Request, res: express.Response) => {
    res.status(404).json({ error: { message: "Not found", code: -32004 } });
  });
  // Express error handler (4-arg signature is how Express detects it). Catches
  // anything thrown in middleware (e.g. body parsing) and returns JSON.
  app.use(
    (
      err: unknown,
      _req: express.Request,
      res: express.Response,
      _next: express.NextFunction
    ) => {
      console.error("[api] unhandled error:", err);
      if (res.headersSent) return;
      res.status(500).json({ error: { message: "Internal server error", code: -32603 } });
    }
  );
  return app;
}
