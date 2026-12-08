// Referral helpers shared by the admin API, the account page and the browser-side invite capture.

export const REFERRAL_STORAGE_KEY = "icrowd_ref";
/** An invite link is remembered for this long before sign-up. */
export const REFERRAL_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export const REFERRAL_CODE_RE = /^[A-Z0-9]{4,16}$/;

/** "Kasun Perera" → "Kasun P."; no name → "ka•••@gmail.com". Keeps friends' details private. */
export function friendLabel(name: string | null | undefined, email: string): string {
  const parts = (name ?? "").trim().split(/\s+/).filter(Boolean);
  if (parts.length) return parts.length > 1 ? `${parts[0]} ${parts[parts.length - 1][0].toUpperCase()}.` : parts[0];
  const [user, domain] = email.split("@");
  return `${user.slice(0, 2)}•••@${domain ?? ""}`;
}

export type ReferralSettingsInput = {
  referralEnabled: boolean;
  referralInviterPoints: number;
  referralFriendPoints: number;
  referralMinOrder: string;
};

function whole(v: unknown, max: number, label: string): number {
  const n = Number(v);
  if (!Number.isInteger(n) || n < 0 || n > max) throw new Error(`${label} must be a whole number from 0 to ${max.toLocaleString()}`);
  return n;
}

/** Validates the admin form. Throws with a readable message. */
export function parseReferralSettings(body: unknown): ReferralSettingsInput {
  const b = (body ?? {}) as Record<string, unknown>;
  return {
    referralEnabled: Boolean(b.referralEnabled),
    referralInviterPoints: whole(b.referralInviterPoints, 100_000, "Points for the inviter"),
    referralFriendPoints: whole(b.referralFriendPoints, 100_000, "Points for the friend"),
    referralMinOrder: String(whole(b.referralMinOrder, 10_000_000, "Minimum first order")),
  };
}
