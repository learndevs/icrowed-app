import { pgTable, varchar, integer, timestamp, uuid, index } from "drizzle-orm/pg-core";
import { profiles } from "./users";
import { orders } from "./orders";

// ─── Referral programme ───────────────────────────────────────────────────────
/** One personal invite code per customer, created the first time they open the Referrals tab. */
export const referralCodes = pgTable("referral_codes", {
  userId: uuid("user_id")
    .primaryKey()
    .references(() => profiles.id, { onDelete: "cascade" }),
  code: varchar("code", { length: 16 }).notNull().unique(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

/** status: pending → rewarded | not_qualified; rewarded → reversed (first order refunded). */
export const referrals = pgTable(
  "referrals",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    referrerId: uuid("referrer_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    /** Unique: a customer can only ever be referred once. */
    refereeId: uuid("referee_id")
      .notNull()
      .unique()
      .references(() => profiles.id, { onDelete: "cascade" }),
    status: varchar("status", { length: 20 }).default("pending").notNull(),
    orderId: uuid("order_id").references(() => orders.id, { onDelete: "set null" }),
    inviterPoints: integer("inviter_points").default(0).notNull(),
    friendPoints: integer("friend_points").default(0).notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    rewardedAt: timestamp("rewarded_at"),
  },
  (t) => [index("referrals_referrer_idx").on(t.referrerId)],
);
