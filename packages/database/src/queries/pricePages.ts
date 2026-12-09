import { and, asc, eq } from "drizzle-orm";
import { db } from "../db";
import { pricePages } from "../schema";
import { getProducts } from "./products";
import { getBrandBySlug, getCategoryBySlug } from "./categories";

export type PricePageRow = typeof pricePages.$inferSelect;
export type PricePageInput = Omit<typeof pricePages.$inferInsert, "id" | "createdAt" | "updatedAt">;

export function getAllPricePages() {
  return db.select().from(pricePages).orderBy(asc(pricePages.sortOrder), asc(pricePages.title));
}

export function getPublishedPricePages() {
  return db
    .select()
    .from(pricePages)
    .where(eq(pricePages.isPublished, true))
    .orderBy(asc(pricePages.sortOrder), asc(pricePages.title));
}

/** Published pages ticked "Show on home", in sort order. */
export function getHomePricePages(limit = 6) {
  return db
    .select()
    .from(pricePages)
    .where(and(eq(pricePages.isPublished, true), eq(pricePages.showOnHome, true)))
    .orderBy(asc(pricePages.sortOrder), asc(pricePages.title))
    .limit(limit);
}

export async function getPricePageBySlug(slug: string) {
  const [row] = await db.select().from(pricePages).where(eq(pricePages.slug, slug));
  return row ?? null;
}

export async function getPricePageById(id: string) {
  const [row] = await db.select().from(pricePages).where(eq(pricePages.id, id));
  return row ?? null;
}

export async function createPricePage(data: PricePageInput) {
  const [row] = await db.insert(pricePages).values(data).returning();
  return row;
}

export async function updatePricePage(id: string, data: Partial<PricePageInput>) {
  const [row] = await db
    .update(pricePages)
    .set({ ...data, updatedAt: new Date() })
    .where(eq(pricePages.id, id))
    .returning();
  return row ?? null;
}

export async function deletePricePage(id: string) {
  const [row] = await db.delete(pricePages).where(eq(pricePages.id, id)).returning();
  return row ?? null;
}

/** Active products matching the page's filter. A category/brand that doesn't exist matches nothing (never "everything"). */
export async function getProductsForPricePage(
  page: Pick<PricePageRow, "categorySlug" | "brandSlug" | "nameContains">,
) {
  const [category, brand] = await Promise.all([
    page.categorySlug ? getCategoryBySlug(page.categorySlug) : null,
    page.brandSlug ? getBrandBySlug(page.brandSlug) : null,
  ]);
  if ((page.categorySlug && !category) || (page.brandSlug && !brand)) return [];
  return getProducts({
    categoryId: category?.id,
    brandId: brand?.id,
    search: page.nameContains?.trim() || undefined,
    limit: 100,
  });
}
