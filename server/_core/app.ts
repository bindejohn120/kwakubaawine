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
  return app;
}
