import { bigint, boolean, integer, numeric, pgTable, serial, timestamp, uuid, varchar } from "drizzle-orm/pg-core";

export const storeCounts = pgTable("store_counts", {
  id: serial("id").primaryKey(),
  location: varchar("location", { length: 20 }).notNull(),
  locationName: varchar("location_name", { length: 60 }).notNull(),
  status: varchar("status", { length: 10 }).$type<"draft" | "submitted">().notNull().default("draft"),
  fullCount: boolean("full_count").notNull().default(false),
  createdBy: varchar("created_by", { length: 255 }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  submittedBy: varchar("submitted_by", { length: 255 }),
  submittedAt: timestamp("submitted_at", { withTimezone: true }),
  /** The COUNT event sent to the POS; posted once the POS has applied it. */
  eventSeq: bigint("event_seq", { mode: "number" }),
});

/** One row per scan; the counted quantity is the sum. `id` comes from the phone. */
export const storeCountScans = pgTable("store_count_scans", {
  id: uuid("id").primaryKey(),
  countId: integer("count_id")
    .notNull()
    .references(() => storeCounts.id, { onDelete: "cascade" }),
  code: varchar("code", { length: 30 }).notNull(),
  quantity: numeric("quantity", { precision: 14, scale: 3 }).notNull(),
  at: timestamp("at", { withTimezone: true }).notNull().defaultNow(),
});
