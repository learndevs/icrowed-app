-- Migration: storefront Christmas snow toggle (0003_christmas_effect)
-- Run: psql "$DATABASE_URL" -f packages/database/drizzle/0003_christmas_effect.sql

ALTER TABLE "store_settings"
  ADD COLUMN IF NOT EXISTS "christmas_effect" boolean DEFAULT false NOT NULL;
