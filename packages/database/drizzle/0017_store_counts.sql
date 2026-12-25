-- Migration: store stock counts sent to the POS (0017_store_counts)
-- Run: psql "$DATABASE_URL" -f packages/database/drizzle/0017_store_counts.sql

CREATE TABLE IF NOT EXISTS "store_counts" (
  "id" serial PRIMARY KEY,
  "location" varchar(20) NOT NULL,
  "location_name" varchar(60) NOT NULL,
  "status" varchar(10) NOT NULL DEFAULT 'draft' CHECK ("status" IN ('draft', 'submitted')),
  "full_count" boolean NOT NULL DEFAULT false,
  "created_by" varchar(255) NOT NULL,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "submitted_by" varchar(255),
  "submitted_at" timestamptz,
  "event_seq" bigint
);
-- One open count per store: a second phone joins it.
CREATE UNIQUE INDEX IF NOT EXISTS "store_counts_open_idx" ON "store_counts" ("location") WHERE "status" = 'draft';

-- One row per scan; the counted quantity is the sum. id comes from the phone, so sending a scan twice counts it once.
CREATE TABLE IF NOT EXISTS "store_count_scans" (
  "id" uuid PRIMARY KEY,
  "count_id" integer NOT NULL REFERENCES "store_counts" ("id") ON DELETE CASCADE,
  "code" varchar(30) NOT NULL,
  "quantity" numeric(14,3) NOT NULL,
  "at" timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS "store_count_scans_count_idx" ON "store_count_scans" ("count_id", "code");
