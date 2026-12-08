-- Migration: configurable background of the home carousel band (0005_hero_bg_color)
-- Run: psql "$DATABASE_URL" -f packages/database/drizzle/0005_hero_bg_color.sql

ALTER TABLE "store_settings"
  ADD COLUMN IF NOT EXISTS "hero_bg_color" varchar(7) DEFAULT '#ffffff' NOT NULL;
