-- Migration: home page scrolling brand line (0010_brand_marquee)
-- Run: psql "$DATABASE_URL" -f packages/database/drizzle/0010_brand_marquee.sql

ALTER TABLE "store_settings"
  ADD COLUMN IF NOT EXISTS "brand_marquee_enabled" boolean DEFAULT false NOT NULL;
