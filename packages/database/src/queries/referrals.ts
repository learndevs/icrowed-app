import { randomInt } from "node:crypto";
import { alias } from "drizzle-orm/pg-core";
import { count, desc, eq } from "drizzle-orm";
import { db } from "../db";
import { orders, profiles, referralCodes, referrals } from "../schema";
import { getLoyaltySettings } from "./loyalty";

// No 0/O/1/I/L: codes get read out loud and typed from WhatsApp.
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

function newCode() {
  return Array.from({ length: 8 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");
}

export async function getOrCreateReferralCode(userId: string): Promise<string> {
  for (let i = 0; i < 5; i++) {
    const [row] = await db.select().from(referralCodes).where(eq(referralCodes.userId, userId));
    if (row) return row.code;
    // A clash on either the user (parallel request) or the code just loops and re-reads.
    await db.insert(referralCodes).values({ userId, code: newCode() }).onConflictDoNothing();
  }
  throw new Error("Could not create a referral code");
}

export type ClaimResult = { ok: true } | { ok: false; reason: string };

/** Links a newly signed-up customer to whoever invited them. */
export async function claimReferral(refereeId: string, rawCode: string): Promise<ClaimResult> {
  const settings = await getLoyaltySettings();
  if (!settings.referralEnabled) return { ok: false, reason: "The referral programme is not running" };

  const code = rawCode.trim().toUpperCase();
  const [owner] = await db.select().from(referralCodes).where(eq(referralCodes.code, code));
  if (!owner) return { ok: false, reason: "Invite code not found" };
  if (owner.userId === refereeId) return { ok: false, reason: "You can't use your own invite link" };

  const [{ n }] = await db.select({ n: count() }).from(orders).where(eq(orders.userId, refereeId));
  if (n > 0) return { ok: false, reason: "Invite links are for new customers only" };

  const inserted = await db
    .insert(referrals)
    .values({ referrerId: owner.userId, refereeId })
    .onConflictDoNothing()
    .returning();
  return inserted.length ? { ok: true } : { ok: false, reason: "You have already joined with an invite" };
}

/** Customer's Referrals tab. */
export async function getReferralSummary(userId: string) {
  const [settings, code] = await Promise.all([getLoyaltySettings(), getOrCreateReferralCode(userId)]);
  const friends = await db
    .select({
      id: referrals.id,
      status: referrals.status,
      inviterPoints: referrals.inviterPoints,
      createdAt: referrals.createdAt,
      name: profiles.fullName,
      email: profiles.email,
    })
    .from(referrals)
    .innerJoin(profiles, eq(profiles.id, referrals.refereeId))
    .where(eq(referrals.referrerId, userId))
    .orderBy(desc(referrals.createdAt));
  return { settings, code, friends };
}

/** Admin Referrals page. */
export async function listReferralsForAdmin(limit = 200) {
  const inviter = alias(profiles, "inviter");
  const friend = alias(profiles, "friend");
  return db
    .select({
      id: referrals.id,
      status: referrals.status,
      inviterPoints: referrals.inviterPoints,
      friendPoints: referrals.friendPoints,
      createdAt: referrals.createdAt,
      rewardedAt: referrals.rewardedAt,
      inviterName: inviter.fullName,
      inviterEmail: inviter.email,
      friendName: friend.fullName,
      friendEmail: friend.email,
    })
    .from(referrals)
    .innerJoin(inviter, eq(inviter.id, referrals.referrerId))
    .innerJoin(friend, eq(friend.id, referrals.refereeId))
    .orderBy(desc(referrals.createdAt))
    .limit(limit);
}
