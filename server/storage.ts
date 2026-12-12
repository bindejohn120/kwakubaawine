// Storage for uploaded assets. In production (Supabase configured) files go to
// a Supabase Storage bucket and a public URL is returned. Otherwise they are
// written under <project>/uploads and served by Express at /uploads/<key>.
import { mkdirSync, writeFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { dirname, join, resolve } from "node:path";
import { createClient } from "@supabase/supabase-js";
import { ENV } from "./_core/env";

const UPLOAD_DIR = process.env.UPLOAD_DIR
  ? resolve(process.env.UPLOAD_DIR)
  : resolve(process.cwd(), "uploads");

export function getUploadDir(): string {
  return UPLOAD_DIR;
}

function normalizeKey(relKey: string): string {
  return relKey.replace(/^\/+/, "");
}

function appendHashSuffix(relKey: string): string {
  const hash = randomUUID().replace(/-/g, "").slice(0, 8);
  const lastDot = relKey.lastIndexOf(".");
  if (lastDot === -1) return `${relKey}_${hash}`;
  return `${relKey.slice(0, lastDot)}_${hash}${relKey.slice(lastDot)}`;
}

/** Store a publicly deliverable asset and return its public URL. */
export async function storagePutPublic(
  relKey: string,
  data: Buffer | Uint8Array | string,
  contentType = "application/octet-stream"
): Promise<{ key: string; url: string }> {
  const key = appendHashSuffix(normalizeKey(relKey));
  const buffer = typeof data === "string" ? Buffer.from(data) : Buffer.from(data);

  if (ENV.hasSupabaseStorage) {
    const supabase = createClient(ENV.supabaseUrl, ENV.supabaseServiceRoleKey, {
      auth: { persistSession: false },
    });
    const bucket = ENV.supabaseStorageBucket;
    const { error } = await supabase.storage.from(bucket).upload(key, buffer, {
      contentType,
      upsert: true,
    });
    if (error) throw new Error(`Supabase Storage upload failed: ${error.message}`);
    const { data } = supabase.storage.from(bucket).getPublicUrl(key);
    return { key, url: data.publicUrl };
  }

  const filePath = join(UPLOAD_DIR, key);
  mkdirSync(dirname(filePath), { recursive: true });
  writeFileSync(filePath, buffer);
  return { key, url: `/uploads/${key}` };
}
