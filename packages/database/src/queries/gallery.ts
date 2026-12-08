import { asc, eq, sql } from "drizzle-orm";
import { db } from "../db";
import { galleryImages } from "../schema";

export type GalleryImageRow = typeof galleryImages.$inferSelect;

export function getActiveGalleryImages() {
  return db.select().from(galleryImages).where(eq(galleryImages.isActive, true)).orderBy(asc(galleryImages.sortOrder), asc(galleryImages.createdAt));
}

export function getAllGalleryImages() {
  return db.select().from(galleryImages).orderBy(asc(galleryImages.sortOrder), asc(galleryImages.createdAt));
}

/** New photos go to the end of the gallery. */
export async function createGalleryImage(data: { id: string; imageUrl: string; caption: string | null }) {
  const [{ next }] = await db
    .select({ next: sql<number>`coalesce(max(${galleryImages.sortOrder}), -1)::int + 1` })
    .from(galleryImages);
  const [row] = await db.insert(galleryImages).values({ ...data, sortOrder: next }).returning();
  return row;
}

export async function updateGalleryImage(
  id: string,
  data: Partial<Pick<GalleryImageRow, "caption" | "isActive" | "sortOrder">>,
) {
  const [row] = await db.update(galleryImages).set(data).where(eq(galleryImages.id, id)).returning();
  return row ?? null;
}

export async function deleteGalleryImage(id: string) {
  const [row] = await db.delete(galleryImages).where(eq(galleryImages.id, id)).returning();
  return row ?? null;
}
