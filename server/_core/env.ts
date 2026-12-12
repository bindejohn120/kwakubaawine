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
};
