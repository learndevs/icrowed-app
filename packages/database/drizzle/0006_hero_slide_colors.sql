-- Migration: optional tagline / title / button colours per carousel slide (0006_hero_slide_colors)
-- NULL = automatic colour, so existing slides look unchanged.
-- Run: psql "$DATABASE_URL" -f packages/database/drizzle/0006_hero_slide_colors.sql

ALTER TABLE "hero_slides" ADD COLUMN IF NOT EXISTS "tagline_color" varchar(7);
ALTER TABLE "hero_slides" ADD COLUMN IF NOT EXISTS "title_color" varchar(7);
ALTER TABLE "hero_slides" ADD COLUMN IF NOT EXISTS "button_color" varchar(7);
