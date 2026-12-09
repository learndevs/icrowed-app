import {
  pgTable,
  serial,
  text,
  varchar,
  boolean,
  decimal,
  timestamp,
  jsonb,
} from "drizzle-orm/pg-core";

/** Single-row table: id = 1. Holds high-level store-wide settings. */
export const storeSettings = pgTable("store_settings", {
  id: serial("id").primaryKey(),
  storeName: varchar("store_name", { length: 255 }).notNull().default("iCrowd"),
  storeEmail: varchar("store_email", { length: 255 }),
  supportPhone: varchar("support_phone", { length: 30 }),
  currency: varchar("currency", { length: 8 }).notNull().default("LKR"),

  // Tax
  taxRatePercent: decimal("tax_rate_percent", { precision: 5, scale: 2 })
    .notNull()
    .default("0"),
  taxInclusive: boolean("tax_inclusive").notNull().default(false),

  // Address
  addressLine1: text("address_line1"),
  addressLine2: text("address_line2"),
  city: varchar("city", { length: 100 }),
  country: varchar("country", { length: 100 }).default("Sri Lanka"),

  // Branding
  logoUrl: text("logo_url"),
  faviconUrl: text("favicon_url"),

  // Socials  { facebook, instagram, twitter, tiktok, youtube }
  socialLinks: jsonb("social_links"),

  // Policies  { refund, shipping, privacy, terms } as HTML strings
  policies: jsonb("policies"),

  /** Bank deposit details shown at checkout { bankName, accountName, accountNumber, branch, instructions } */
  bankDetails: jsonb("bank_details"),

  /** Contact page content { heading, subtitle, phone2 } */
  contactPage: jsonb("contact_page"),

  /** Seasonal snow animation on the storefront */
  christmasEffect: boolean("christmas_effect").notNull().default(false),

  /** Background colour of the band around the home page carousel */
  heroBgColor: varchar("hero_bg_color", { length: 7 }).notNull().default("#ffffff"),

  /** Floating WhatsApp chat button */
  whatsappEnabled: boolean("whatsapp_enabled").notNull().default(false),
  whatsappNumber: varchar("whatsapp_number", { length: 20 }),

  /** Monthly "Spin & Win" wheel for logged-in customers */
  spinGameEnabled: boolean("spin_game_enabled").notNull().default(false),
  /** Hide the Spin & Win button once the customer has used this month's spin */
  spinHideAfterPlay: boolean("spin_hide_after_play").notNull().default(true),
  /** Percent chance per prize: { none, p200, free, p500 }, adds up to 100. Validated in the settings API. */
  spinOdds: jsonb("spin_odds").$type<Record<string, number>>().notNull().default({ none: 60, p200: 20, free: 10, p500: 10 }),

  /** Shop photo bento gallery on the home page */
  galleryEnabled: boolean("gallery_enabled").notNull().default(false),

  /** Scrolling line of brand names on the home page */
  brandMarqueeEnabled: boolean("brand_marquee_enabled").notNull().default(false),

  /** "Price guides" bento section on the home page */
  priceGuidesHomeEnabled: boolean("price_guides_home_enabled").notNull().default(false),

  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});
