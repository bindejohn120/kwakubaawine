import type { CookieOptions, Request } from "express";

/**
 * Session cookie options. Cross-site + Secure are only needed when the app is
 * served over HTTPS (e.g. an embedded preview). For plain localhost HTTP we use
 * `SameSite=Lax` without `Secure` so the browser actually stores the cookie.
 */
export function getSessionCookieOptions(req: Request): CookieOptions {
  const isHttps = req.protocol === "https" || req.secure;
  return {
    httpOnly: true,
    path: "/",
    sameSite: isHttps ? "none" : "lax",
    secure: isHttps,
  };
}
