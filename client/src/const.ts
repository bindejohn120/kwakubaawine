export { COOKIE_NAME, ONE_YEAR_MS } from "@shared/const";

// Single entry point for "take me to sign-in". The standalone app uses a local
// email/password form rendered inside the admin workspace, so this simply
// navigates there.
export const startLogin = () => {
  if (typeof window !== "undefined") {
    window.location.href = "/admin";
  }
};
