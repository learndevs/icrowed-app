-- Migration: home page hero carousel (0004_hero_slides)
-- Run: psql "$DATABASE_URL" -f packages/database/drizzle/0004_hero_slides.sql

BEGIN;

CREATE TABLE IF NOT EXISTS "hero_slides" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "title" varchar(120) NOT NULL,
  "tagline" varchar(200),
  "price_text" varchar(60),
  "chip1" varchar(40),
  "chip2" varchar(40),
  "cta_label" varchar(40),
  "link_url" text,
  "image_url" text,
  "bg_color" varchar(7) DEFAULT '#f5f5f7' NOT NULL,
  "is_active" boolean DEFAULT true NOT NULL,
  "sort_order" integer DEFAULT 0 NOT NULL,
  "created_at" timestamp DEFAULT now() NOT NULL,
  "updated_at" timestamp DEFAULT now() NOT NULL
);

-- Test slides (only inserted into an empty table). Edit or delete them in Admin → Home Carousel.
INSERT INTO "hero_slides" ("title", "tagline", "price_text", "chip1", "chip2", "cta_label", "link_url", "image_url", "bg_color", "sort_order")
SELECT * FROM (VALUES
  ('iPhone 17 Pro', 'Now in stock · Official warranty', 'From LKR 389,000', '256GB', 'A19 Pro chip', 'Shop phones', '/categories/phones', '/home/hero/phone.png', '#f5f5f7', 1),
  ('DJI Drones', 'Capture Sri Lanka from the sky', 'From LKR 145,000', '4K HDR video', 'Obstacle sensing', 'Shop drones', '/categories/drones', '/home/hero/drone.png', '#dbeafe', 2),
  ('Wireless Earbuds', 'Noise cancelling, all-day battery', 'From LKR 12,500', 'ANC', '30h battery', 'Shop earbuds', '/categories/earbuds', '/home/hero/earbuds-hero.png', '#0b1e33', 3)
) AS seed
WHERE NOT EXISTS (SELECT 1 FROM "hero_slides");

COMMIT;
