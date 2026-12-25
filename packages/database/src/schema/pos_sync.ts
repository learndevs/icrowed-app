import {
  bigint,
  bigserial,
  boolean,
  integer,
  jsonb,
  numeric,
  pgTable,
  timestamp,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

export type PosEventType = "SALE" | "CANCEL" | "RETURN" | "COUNT";
export type PosEventLine = { code: string; quantity: number };
export type PosLocation = { code: string; name: string };

/** Single row (id = 1). */
export const posSyncState = pgTable("pos_sync_state", {
  id: integer("id").primaryKey().default(1),
  mode: varchar("mode", { length: 10 }).$type<"website" | "pos">().notNull().default("website"),
  streamId: uuid("stream_id").notNull().defaultRandom(),
  appliedSeq: bigint("applied_seq", { mode: "number" }).notNull().default(0),
  tokenHash: varchar("token_hash", { length: 64 }),
  locations: jsonb("locations").$type<PosLocation[]>().notNull().default([]),
  lastPushAt: timestamp("last_push_at", { withTimezone: true }),
  lastFullAt: timestamp("last_full_at", { withTimezone: true }),
});

/** Append-only outbox the POS collects. */
export const posEvents = pgTable("pos_events", {
  seq: bigserial("seq", { mode: "number" }).primaryKey(),
  id: uuid("id").notNull().unique().defaultRandom(),
  type: varchar("type", { length: 10 }).$type<PosEventType>().notNull(),
  reference: varchar("reference", { length: 60 }).notNull(),
  location: varchar("location", { length: 20 }),
  fullCount: boolean("full_count").notNull().default(false),
  countedBy: varchar("counted_by", { length: 120 }),
  lines: jsonb("lines").$type<PosEventLine[]>().notNull(),
  at: timestamp("at", { withTimezone: true }).notNull().defaultNow(),
});

/** What the POS last said about each product code (upper case SKU). */
export const posStock = pgTable("pos_stock", {
  code: varchar("code", { length: 30 }).primaryKey(),
  name: varchar("name", { length: 255 }).notNull(),
  unit: varchar("unit", { length: 12 }).notNull().default("EA"),
  active: boolean("active").notNull().default(true),
  /** null = the POS does not track this product's stock */
  quantity: numeric("quantity", { precision: 14, scale: 3 }),
  priceMinor: bigint("price_minor", { mode: "number" }),
  oldPriceMinor: bigint("old_price_minor", { mode: "number" }),
  /** The quantity already includes our events up to this one. */
  asOfSeq: bigint("as_of_seq", { mode: "number" }).notNull(),
  syncId: varchar("sync_id", { length: 60 }),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const posBarcodes = pgTable("pos_barcodes", {
  barcode: varchar("barcode", { length: 60 }).primaryKey(),
  code: varchar("code", { length: 30 })
    .notNull()
    .references(() => posStock.code, { onDelete: "cascade" }),
  packQty: numeric("pack_qty", { precision: 14, scale: 3 }).notNull().default("1"),
});
