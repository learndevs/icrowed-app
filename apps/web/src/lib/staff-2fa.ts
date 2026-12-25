// Staff (admin/operator) sign-in rules for two-step verification. Pure, so it can be self-checked.

/** Off only under `next dev`. `next build` and `next start` always set "production", and anything else keeps it on. */
export const staff2faRequired = (nodeEnv = process.env.NODE_ENV as string | undefined) => nodeEnv !== "development";

/** Staff admin access lasts at most this long after signing in. */
export const STAFF_SESSION_HOURS = 12;

/**
 * Better Auth endpoints allowed to create a staff session.
 * - /sign-in/email: password step; the two-factor plugin deletes this session again when 2FA is on.
 * - /two-factor/verify-*: the real sign-in after the code (also used once while setting 2FA up).
 * - /change-password: re-issues the current session.
 * Everything else (Google sign-in, email-verification auto sign-in, …) would skip the code, so it is refused.
 */
const STAFF_SESSION_PATHS = new Set([
  "/sign-in/email",
  "/two-factor/verify-totp",
  "/two-factor/verify-backup-code",
  "/change-password",
]);

export function staffSessionAllowed(path: string | null | undefined): boolean {
  return Boolean(path && STAFF_SESSION_PATHS.has(path));
}

/** Paths whose new session means "a staff member just finished signing in with their code". */
export function isStaffCodeSignIn(path: string | null | undefined): boolean {
  return path === "/two-factor/verify-totp" || path === "/two-factor/verify-backup-code";
}

export const isStaffRole = (role: string | null | undefined) => role === "admin" || role === "operator";

/**
 * Admin access ends STAFF_SESSION_HOURS after sign-in. Checked on use rather than stored as the session expiry,
 * because Better Auth slides the stored expiry forward whenever the session is used.
 */
export function staffSessionExpired(sessionCreatedAt: Date, now = new Date()): boolean {
  return now.getTime() - sessionCreatedAt.getTime() > STAFF_SESSION_HOURS * 3600_000;
}
