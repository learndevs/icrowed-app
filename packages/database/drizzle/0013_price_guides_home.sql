-- Migration: home page "Price guides" bento (0013_price_guides_home)
-- Run: psql "$DATABASE_URL" -f packages/database/drizzle/0013_price_guides_home.sql
ALTER TABLE "price_pages" ADD COLUMN IF NOT EXISTS "image_url" varchar(500);
ALTER TABLE "price_pages" ADD COLUMN IF NOT EXISTS "show_on_home" boolean DEFAULT false NOT NULL;
ALTER TABLE "store_settings"
  ADD COLUMN IF NOT EXISTS "price_guides_home_enabled" boolean DEFAULT false NOT NULL;

-- Starter picks, only while no page is on the home page yet (so re-runs never undo admin choices).
UPDATE "price_pages" SET "show_on_home" = true
WHERE "slug" IN ('iphone-price-sri-lanka', 'dji-drone-price-sri-lanka', 'wireless-earbuds-price-sri-lanka',
                 'power-bank-price-sri-lanka', 'jbl-speaker-price-sri-lanka')
  AND NOT EXISTS (SELECT 1 FROM "price_pages" WHERE "show_on_home");
