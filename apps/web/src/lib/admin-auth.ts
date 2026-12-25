import "server-only";

import { db, profiles } from "@icrowd/database";
import { eq } from "drizzle-orm";
import { getSessionUser } from "@/lib/session";
import { staff2faRequired, staffSessionExpired } from "@/lib/staff-2fa";

export type StaffRole = "admin" | "operator";

export type VerifiedStaff = {
  userId: string;
  email: string;
  role: StaffRole;
  twoFactorEnabled: boolean;
};

/**
 * Current staff member from the Better Auth session; role is re-read from Postgres.
 * Staff without an authenticator app count as signed out, except on the 2FA setup page (`allowWithout2fa`).
 */
export async function getStaffFromSession(opts?: { allowWithout2fa?: boolean }): Promise<VerifiedStaff | null> {
  const user = await getSessionUser();
  if (!user) return null;

  const [profile] = await db
    .select({ role: profiles.role, email: profiles.email, isActive: profiles.isActive, twoFactorEnabled: profiles.twoFactorEnabled })
    .from(profiles)
    .where(eq(profiles.id, user.id));

  if (!profile?.isActive) return null;
  if (profile.role !== "admin" && profile.role !== "operator") return null;
  const twoFactorEnabled = profile.twoFactorEnabled || !staff2faRequired();
  if (!twoFactorEnabled && !opts?.allowWithout2fa) return null;
  // Admin needs a fresh sign-in (password + code) every 12 hours.
  if (staffSessionExpired(user.sessionCreatedAt)) return null;

  return { userId: user.id, email: profile.email, role: profile.role, twoFactorEnabled };
}
