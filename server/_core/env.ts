// Runtime configuration for the standalone app. Every value has a working
// default so the project runs from the terminal without any platform services.
export const ENV = {
  /** Secret used to sign session cookies. Override with SESSION_SECRET in production. */
  get sessionSecret(): string {
    return process.env.SESSION_SECRET ?? process.env.MANUS_JWT_SECRET ?? "kwakubaawine-local-dev-secret";
  },
  /** Alias kept for the session helper. */
  get cookieSecret(): string {
    return this.sessionSecret;
  },
  /** Email that should always be treated as the site owner/admin. Optional. */
  get ownerEmail(): string {
    return (process.env.OWNER_EMAIL ?? "").trim().toLowerCase();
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
