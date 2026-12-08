import { pgTable, text, varchar, integer, boolean, timestamp, uuid } from "drizzle-orm/pg-core";

// ─── Home page hero carousel ──────────────────────────────────────────────────
export const heroSlides = pgTable("hero_slides", {
  id: uuid("id").primaryKey().defaultRandom(),
  title: varchar("title", { length: 120 }).notNull(),
  tagline: varchar("tagline", { length: 200 }),
  priceText: varchar("price_text", { length: 60 }),
  chip1: varchar("chip1", { length: 40 }),
  chip2: varchar("chip2", { length: 40 }),
  ctaLabel: varchar("cta_label", { length: 40 }),
  linkUrl: text("link_url"),
  imageUrl: text("image_url"),
  bgColor: varchar("bg_color", { length: 7 }).default("#f5f5f7").notNull(),
  /** Optional text/button colours; null = automatic (based on bgColor). */
  taglineColor: varchar("tagline_color", { length: 7 }),
  titleColor: varchar("title_color", { length: 7 }),
  buttonColor: varchar("button_color", { length: 7 }),
  isActive: boolean("is_active").default(true).notNull(),
  sortOrder: integer("sort_order").default(0).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});
