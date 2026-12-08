-- Migration: option to keep showing the Spin & Win button after the monthly spin (0008_spin_hide_after_play)
-- Run: psql "$DATABASE_URL" -f packages/database/drizzle/0008_spin_hide_after_play.sql

ALTER TABLE "store_settings"
  ADD COLUMN IF NOT EXISTS "spin_hide_after_play" boolean DEFAULT true NOT NULL;
