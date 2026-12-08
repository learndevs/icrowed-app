-- Migration: referral programme (0011_referrals)
-- Run: psql "$DATABASE_URL" -f packages/database/drizzle/0011_referrals.sql

ALTER TABLE "loyalty_settings"
  ADD COLUMN IF NOT EXISTS "referral_enabled" boolean DEFAULT false NOT NULL,
  ADD COLUMN IF NOT EXISTS "referral_inviter_points" integer DEFAULT 500 NOT NULL,
  ADD COLUMN IF NOT EXISTS "referral_friend_points" integer DEFAULT 500 NOT NULL,
  ADD COLUMN IF NOT EXISTS "referral_min_order" numeric(12, 2) DEFAULT '5000' NOT NULL;

CREATE TABLE IF NOT EXISTS "referral_codes" (
  "user_id" uuid PRIMARY KEY NOT NULL REFERENCES "profiles"("id") ON DELETE CASCADE,
  "code" varchar(16) NOT NULL UNIQUE,
  "created_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "referrals" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "referrer_id" uuid NOT NULL REFERENCES "profiles"("id") ON DELETE CASCADE,
  "referee_id" uuid NOT NULL UNIQUE REFERENCES "profiles"("id") ON DELETE CASCADE,
  "status" varchar(20) DEFAULT 'pending' NOT NULL,
  "order_id" uuid REFERENCES "orders"("id") ON DELETE SET NULL,
  "inviter_points" integer DEFAULT 0 NOT NULL,
  "friend_points" integer DEFAULT 0 NOT NULL,
  "created_at" timestamp DEFAULT now() NOT NULL,
  "rewarded_at" timestamp
);

CREATE INDEX IF NOT EXISTS "referrals_referrer_idx" ON "referrals" ("referrer_id");
