export const COOKIE_NAME = "webdev_app_session";
export const ONE_YEAR_MS = 1000 * 60 * 60 * 24 * 365;
// Admin session lifetime. Previously the login handler reused ONE_YEAR_MS, which
// kept an administrator signed in for a full year — long enough that opening
// /admin looked like "no login required", and long enough that a session cookie
// copied or left on a shared machine stayed useful for months. A 12-hour window
// still covers a full working day on one device but self-heals afterwards.
export const SESSION_TTL_MS = 1000 * 60 * 60 * 12;
export const UNAUTHED_ERR_MSG = 'Please login (10001)';
export const NOT_ADMIN_ERR_MSG = 'You do not have required permission (10002)';
