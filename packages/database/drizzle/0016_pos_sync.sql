-- Migration: stock returned on cancel/refund, and the POS connection (0016_pos_sync)
-- Run: psql "$DATABASE_URL" -f packages/database/drizzle/0016_pos_sync.sql

-- Set once, when a cancelled / refunded order's items go back into stock.
ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "stock_returned_at" timestamp;

-- Single row (id = 1). mode: 'website' = stock edited here, 'pos' = stock and web prices come from the POS.
CREATE TABLE IF NOT EXISTS "pos_sync_state" (
  "id" integer PRIMARY KEY DEFAULT 1 CHECK ("id" = 1),
  "mode" varchar(10) NOT NULL DEFAULT 'website' CHECK ("mode" IN ('website', 'pos')),
  "stream_id" uuid NOT NULL DEFAULT gen_random_uuid(),
  "applied_seq" bigint NOT NULL DEFAULT 0,
  "token_hash" varchar(64),
  "locations" jsonb NOT NULL DEFAULT '[]'::jsonb,
  "last_push_at" timestamptz,
  "last_full_at" timestamptz
);
INSERT INTO "pos_sync_state" ("id") VALUES (1) ON CONFLICT DO NOTHING;

-- Sales, cancels, returns and counts for the POS to collect. Append-only.
CREATE TABLE IF NOT EXISTS "pos_events" (
  "seq" bigserial PRIMARY KEY,
  "id" uuid NOT NULL UNIQUE DEFAULT gen_random_uuid(),
  "type" varchar(10) NOT NULL CHECK ("type" IN ('SALE', 'CANCEL', 'RETURN', 'COUNT')),
  "reference" varchar(60) NOT NULL,
  "location" varchar(20),
  "full_count" boolean NOT NULL DEFAULT false,
  "counted_by" varchar(120),
  "lines" jsonb NOT NULL,
  "at" timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS "pos_events_reference_idx" ON "pos_events" ("reference");

-- What the POS last said about each product code (upper case SKU).
CREATE TABLE IF NOT EXISTS "pos_stock" (
  "code" varchar(30) PRIMARY KEY,
  "name" varchar(255) NOT NULL,
  "unit" varchar(12) NOT NULL DEFAULT 'EA',
  "active" boolean NOT NULL DEFAULT true,
  "quantity" numeric(14,3),
  "price_minor" bigint,
  "old_price_minor" bigint,
  "as_of_seq" bigint NOT NULL,
  "sync_id" varchar(60),
  "updated_at" timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS "pos_barcodes" (
  "barcode" varchar(60) PRIMARY KEY,
  "code" varchar(30) NOT NULL REFERENCES "pos_stock" ("code") ON DELETE CASCADE,
  "pack_qty" numeric(14,3) NOT NULL DEFAULT 1
);
CREATE INDEX IF NOT EXISTS "pos_barcodes_code_idx" ON "pos_barcodes" ("code");
