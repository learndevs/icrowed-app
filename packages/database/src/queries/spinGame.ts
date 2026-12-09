import { and, eq } from "drizzle-orm";
import { db } from "../db";
import { coupons, spinPlays } from "../schema";
import { addBonusPoints } from "./loyalty";
import { getActiveDeliveryTypes } from "./deliveryTypes";

export type SpinPlayRow = typeof spinPlays.$inferSelect;

export async function getSpinPlay(userId: string, period: string): Promise<SpinPlayRow | null> {
  const [row] = await db
    .select()
    .from(spinPlays)
    .where(and(eq(spinPlays.userId, userId), eq(spinPlays.period, period)));
  return row ?? null;
}

/** Value of a "free delivery" coupon: the dearest active delivery option. */
export async function freeDeliveryCouponValue(): Promise<number> {
  const types = await getActiveDeliveryTypes();
  return Math.max(0, ...types.map((t) => Number(t.priceLkr)));
}

/**
 * Records the month's play and grants its prize atomically.
 * Returns null when the customer already played this period.
 */
export async function playSpin(args: {
  userId: string;
  period: string;
  segment: number;
  prize: "points" | "free_delivery" | "none";
  points: number;
  couponCode: string | null;
  couponValue: number;
}): Promise<SpinPlayRow | null> {
  return db.transaction(async (tx) => {
    const [play] = await tx
      .insert(spinPlays)
      .values({
        userId: args.userId,
        period: args.period,
        segment: args.segment,
        prize: args.prize,
        points: args.points,
        couponCode: args.couponCode,
      })
      .onConflictDoNothing()
      .returning();
    if (!play) return null;

    if (args.prize === "points") {
      await addBonusPoints(tx, {
        userId: args.userId,
        points: args.points,
        note: `Spin & Win prize (${args.period})`,
      });
    } else if (args.couponCode) {
      // shortcut: free delivery is a fixed coupon worth the dearest delivery fee; add a real "shipping" coupon type if fees start varying a lot.
      await tx.insert(coupons).values({
        code: args.couponCode,
        type: "fixed",
        value: String(args.couponValue),
        maxUses: 1,
        isActive: true,
        expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      });
    }
    return play;
  });
}
