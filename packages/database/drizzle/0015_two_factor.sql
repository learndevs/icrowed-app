-- Migration: two-step verification (authenticator app) for staff (0015_two_factor)
-- Run: psql "$DATABASE_URL" -f packages/database/drizzle/0015_two_factor.sql
ALTER TABLE "profiles" ADD COLUMN IF NOT EXISTS "two_factor_enabled" boolean DEFAULT false NOT NULL;

CREATE TABLE IF NOT EXISTS "auth_two_factors" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL REFERENCES "profiles"("id") ON DELETE CASCADE,
  "secret" text NOT NULL,
  "backup_codes" text NOT NULL,
  "verified" boolean DEFAULT true NOT NULL,
  "failed_verification_count" integer DEFAULT 0 NOT NULL,
  "locked_until" timestamp
);
CREATE INDEX IF NOT EXISTS "auth_two_factors_user_idx" ON "auth_two_factors" ("user_id");
CREATE INDEX IF NOT EXISTS "auth_two_factors_secret_idx" ON "auth_two_factors" ("secret");
