import { pgTable, varchar, integer, timestamp, uuid, uniqueIndex } from "drizzle-orm/pg-core";
import { profiles } from "./users";

// ─── Spin & Win: one play per customer per month ──────────────────────────────
export const spinPlays = pgTable(
  "spin_plays",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    /** Month in Sri Lanka time, "YYYY-MM". */
    period: varchar("period", { length: 7 }).notNull(),
    /** Wheel segment index the customer landed on. */
    segment: integer("segment").notNull(),
    /** points | free_delivery | none */
    prize: varchar("prize", { length: 20 }).notNull(),
    points: integer("points").default(0).notNull(),
    couponCode: varchar("coupon_code", { length: 50 }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  // The database itself enforces "once a month", so double-clicks and parallel requests cannot win twice.
  (t) => [uniqueIndex("spin_plays_user_period_uq").on(t.userId, t.period)],
);
