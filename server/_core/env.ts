// Runtime configuration for the standalone app. Every value has a working
// default so the project runs from the terminal without any platform services.
export const ENV = {
  /**
   * Secret used to sign session cookies. Override with SESSION_SECRET in production.
   *
   * Hardening after the 15 Dec 2026 incident: production used a placeholder value that
   * was also printed in a committed document, so anyone with repository read access
   * could mint a valid admin cookie. A guessable or missing secret must now stop the
   * app instead of degrading quietly, so production throws rather than falling back to
   * the literal below. createContext() already treats a failed authentication as
   * "no user", so this fails closed (login form) rather than open.
   */
  get sessionSecret(): string {
    const secret = (process.env.SESSION_SECRET ?? process.env.MANUS_JWT_SECRET ?? "").trim();
    if (this.isProduction && secret.length < 32) {
      throw new Error(
        "SESSION_SECRET is missing or too short for production. Set a random value of at least 32 characters (e.g. `node -p \"require('crypto').randomBytes(48).toString('base64url')\"`)."
      );
    }
    // Local development only: a fixed, non-production key so `pnpm dev` works with no .env.
    return secret || "kwakubaawine-local-dev-secret";
  },
  /** Alias kept for the session helper. */
  get cookieSecret(): string {
    return this.sessionSecret;
  },
  /** Email that should always be treated as the site owner/admin. Optional. */
  get ownerEmail(): string {
    return (process.env.OWNER_EMAIL ?? "").trim().toLowerCase();
  },
  /**
   * Admin bootstrap credentials for the seed script. With public signup removed,
   * this is the only way an administrator account is created. Read by
   * `scripts/seed.ts` (ADMIN_EMAIL / ADMIN_PASSWORD / optional ADMIN_NAME).
   */
  get adminEmail(): string {
    return (process.env.ADMIN_EMAIL ?? "").trim().toLowerCase();
  },
  get adminPassword(): string {
    return process.env.ADMIN_PASSWORD ?? "";
  },
  get adminName(): string {
    return (process.env.ADMIN_NAME ?? "").trim();
  },
  get isProduction(): boolean {
    return process.env.NODE_ENV === "production";
  },
  /** Postgres connection string (Supabase). Empty falls back to local SQLite. */
  get databaseUrl(): string {
    return (process.env.DATABASE_URL ?? "").trim();
  },
  /** Supabase project URL, used for Storage uploads. */
  get supabaseUrl(): string {
    return (process.env.SUPABASE_URL ?? "").trim();
  },
  /** Supabase service-role key. Server-side only — never expose to the client. */
  get supabaseServiceRoleKey(): string {
    return (process.env.SUPABASE_SERVICE_ROLE_KEY ?? "").trim();
  },
  /** Public Storage bucket that holds uploaded article images. */
  get supabaseStorageBucket(): string {
    return (process.env.SUPABASE_STORAGE_BUCKET ?? "article-images").trim();
  },
  /** True when a Postgres connection string is configured. */
  get hasDatabaseUrl(): boolean {
    return this.databaseUrl.length > 0;
  },
  /** True when Supabase Storage is fully configured. */
  get hasSupabaseStorage(): boolean {
    return this.supabaseUrl.length > 0 && this.supabaseServiceRoleKey.length > 0;
  },
};
