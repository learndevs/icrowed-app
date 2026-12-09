import { pgTable, text, varchar, integer, boolean, timestamp, uuid, jsonb } from "drizzle-orm/pg-core";

export type PricePageFaq = { question: string; answer: string };
export type PricePageSection = { heading: string; body: string };
export type PricePageLink = { label: string; href: string };

// ─── "{Product} price in Sri Lanka" SEO pages, managed in the admin ───────────
export const pricePages = pgTable("price_pages", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: varchar("slug", { length: 120 }).notNull().unique(),
  /** Without the month: the page adds " — {Month Year}" itself. */
  title: varchar("title", { length: 160 }).notNull(),
  metaDescription: text("meta_description"),
  intro: text("intro"),
  /** Product filter. All set parts must match; empty parts are ignored. */
  categorySlug: varchar("category_slug", { length: 100 }),
  brandSlug: varchar("brand_slug", { length: 100 }),
  nameContains: varchar("name_contains", { length: 60 }),
  faqs: jsonb("faqs").$type<PricePageFaq[]>().notNull().default([]),
  sections: jsonb("sections").$type<PricePageSection[]>().notNull().default([]),
  relatedLinks: jsonb("related_links").$type<PricePageLink[]>().notNull().default([]),
  isPublished: boolean("is_published").default(true).notNull(),
  sortOrder: integer("sort_order").default(0).notNull(),
  /** Home page "Price guides" bento: card image (falls back to the cheapest product photo). */
  imageUrl: varchar("image_url", { length: 500 }),
  showOnHome: boolean("show_on_home").default(false).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});
