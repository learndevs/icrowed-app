-- Migration: free delivery for bank payments, chosen per delivery type (0018_free_delivery_bank_payment)
-- Run: psql "$DATABASE_URL" -f packages/database/drizzle/0018_free_delivery_bank_payment.sql
ALTER TABLE "delivery_types"
  ADD COLUMN IF NOT EXISTS "free_with_bank_transfer" boolean DEFAULT false NOT NULL;
