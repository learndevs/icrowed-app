-- Migration: WhatsApp button + monthly Spin & Win game (0007_whatsapp_spin_game)
-- Run: psql "$DATABASE_URL" -f packages/database/drizzle/0007_whatsapp_spin_game.sql

ALTER TABLE "store_settings"
  ADD COLUMN IF NOT EXISTS "whatsapp_enabled" boolean DEFAULT false NOT NULL,
  ADD COLUMN IF NOT EXISTS "whatsapp_number" varchar(20),
  ADD COLUMN IF NOT EXISTS "spin_game_enabled" boolean DEFAULT false NOT NULL;

CREATE TABLE IF NOT EXISTS "spin_plays" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL REFERENCES "profiles"("id") ON DELETE CASCADE,
  "period" varchar(7) NOT NULL,
  "segment" integer NOT NULL,
  "prize" varchar(20) NOT NULL,
  "points" integer DEFAULT 0 NOT NULL,
  "coupon_code" varchar(50),
  "created_at" timestamp DEFAULT now() NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS "spin_plays_user_period_uq" ON "spin_plays" ("user_id", "period");
