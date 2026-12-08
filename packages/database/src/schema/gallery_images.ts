import { pgTable, text, varchar, integer, boolean, timestamp, uuid } from "drizzle-orm/pg-core";

// ─── Home page bento gallery (shop photos) ────────────────────────────────────
export const galleryImages = pgTable("gallery_images", {
  id: uuid("id").primaryKey().defaultRandom(),
  imageUrl: text("image_url").notNull(),
  caption: varchar("caption", { length: 120 }),
  isActive: boolean("is_active").default(true).notNull(),
  sortOrder: integer("sort_order").default(0).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});
