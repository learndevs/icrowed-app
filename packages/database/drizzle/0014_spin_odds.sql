-- Migration: Spin & Win odds set in the admin (0014_spin_odds)
-- Run: psql "$DATABASE_URL" -f packages/database/drizzle/0014_spin_odds.sql
-- Percent per result: none = no win. Must add up to 100 (checked by the settings API).
ALTER TABLE "store_settings"
  ADD COLUMN IF NOT EXISTS "spin_odds" jsonb DEFAULT '{"none":60,"p200":20,"free":10,"p500":10}'::jsonb NOT NULL;
