-- Migration: home page bento gallery of shop photos (0009_store_gallery)
-- Run: psql "$DATABASE_URL" -f packages/database/drizzle/0009_store_gallery.sql

ALTER TABLE "store_settings"
  ADD COLUMN IF NOT EXISTS "gallery_enabled" boolean DEFAULT false NOT NULL;

CREATE TABLE IF NOT EXISTS "gallery_images" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "image_url" text NOT NULL,
  "caption" varchar(120),
  "is_active" boolean DEFAULT true NOT NULL,
  "sort_order" integer DEFAULT 0 NOT NULL,
  "created_at" timestamp DEFAULT now() NOT NULL
);
