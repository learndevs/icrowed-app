import { eq, ilike, and, or, exists, gt, lte, desc, asc, sql, count, inArray, type SQL } from "drizzle-orm";
import { db } from "../db";
import {
  products,
  productVariants,
  categories,
  brands,
  orderItems,
} from "../schema";
import { getBrandBySlug, getCategoryBySlug } from "./categories";

export async function getProducts(opts?: {
  categoryId?: string;
  brandId?: string;
  search?: string;
  isFeatured?: boolean;
  limit?: number;
  offset?: number;
}) {
  const conditions = [eq(products.isActive, true)];
  if (opts?.categoryId) conditions.push(eq(products.categoryId, opts.categoryId));
  if (opts?.brandId) conditions.push(eq(products.brandId, opts.brandId));
  if (opts?.isFeatured !== undefined)
    conditions.push(eq(products.isFeatured, opts.isFeatured));
  if (opts?.search)
    conditions.push(ilike(products.name, `%${opts.search}%`));

  return db.query.products.findMany({
    where: and(...conditions),
    with: { images: true, category: true, brand: true },
    orderBy: [desc(products.createdAt)],
    limit: opts?.limit ?? 20,
    offset: opts?.offset ?? 0,
  });
}

/** Home showcase — up to 10 featured products in a 5×2 desktop grid. */
export async function getTopSellingProducts() {
  return db.query.products.findMany({
    where: and(eq(products.isActive, true), eq(products.isFeatured, true)),
    with: { images: true, category: true, brand: true },
    orderBy: [desc(products.updatedAt)],
    limit: 10,
  });
}

/** Active storefront products for a brand identified by URL slug (e.g. `apple`). */
export async function getProductsByBrandSlug(
  brandSlug: string,
  opts?: { limit?: number; offset?: number }
) {
  const brand = await getBrandBySlug(brandSlug);
  if (!brand) return [];
  return getProducts({
    brandId: brand.id,
    limit: opts?.limit ?? 24,
    offset: opts?.offset ?? 0,
  });
}

/** Active storefront products for a category identified by URL slug. */
export async function getProductsByCategorySlug(
  categorySlug: string,
  opts?: { limit?: number; offset?: number }
) {
  const category = await getCategoryBySlug(categorySlug);
  if (!category) return [];
  return getProducts({
    categoryId: category.id,
    limit: opts?.limit ?? 24,
    offset: opts?.offset ?? 0,
  });
}

export async function getProductsAdmin(opts?: {
  search?: string;
  categoryId?: string;
  brandId?: string;
  /** Same rules as the inventory page. */
  stock?: "in" | "low" | "out";
  isActive?: boolean;
  limit?: number;
  offset?: number;
}) {
  const lowAt = sql<number>`coalesce(${products.lowStockThreshold}, 5)`;
  const conditions: (SQL | undefined)[] = [];
  if (opts?.search) {
    const like = `%${opts.search.replace(/[\\%_]/g, "\\$&")}%`;
    conditions.push(
      or(
        ilike(products.name, like),
        ilike(products.sku, like),
        exists(
          db
            .select({ id: productVariants.id })
            .from(productVariants)
            .where(and(eq(productVariants.productId, products.id), ilike(productVariants.sku, like))),
        ),
      ),
    );
  }
  if (opts?.brandId) conditions.push(eq(products.brandId, opts.brandId));
  if (opts?.stock === "out") conditions.push(lte(products.stock, 0));
  if (opts?.stock === "low") conditions.push(gt(products.stock, 0), lte(products.stock, lowAt));
  if (opts?.stock === "in") conditions.push(gt(products.stock, lowAt));
  if (opts?.categoryId) conditions.push(eq(products.categoryId, opts.categoryId));
  if (opts?.isActive !== undefined) conditions.push(eq(products.isActive, opts.isActive));

  const where = conditions.length ? and(...conditions) : undefined;
  const [rows, totals] = await Promise.all([
    db
      .select({
        id: products.id,
        name: products.name,
        slug: products.slug,
        sku: products.sku,
        price: products.price,
        comparePrice: products.comparePrice,
        stock: products.stock,
        lowStockThreshold: products.lowStockThreshold,
        isActive: products.isActive,
        isFeatured: products.isFeatured,
        categoryId: products.categoryId,
        categoryName: categories.name,
        brandId: products.brandId,
        brandName: brands.name,
        createdAt: products.createdAt,
      })
      .from(products)
      .leftJoin(categories, eq(products.categoryId, categories.id))
      .leftJoin(brands, eq(products.brandId, brands.id))
      .where(where)
      // The id settles ties, so no product shows on two pages or on none.
      .orderBy(desc(products.createdAt), desc(products.id))
      .limit(opts?.limit ?? 20)
      .offset(opts?.offset ?? 0),
    db.select({ total: count() }).from(products).where(where),
  ]);
  return { rows, total: totals[0]?.total ?? 0 };
}

/** Slug + updatedAt for sitemap generation — no relations. */
export async function getActiveProductSitemapEntries() {
  return db
    .select({ slug: products.slug, updatedAt: products.updatedAt })
    .from(products)
    .where(eq(products.isActive, true));
}

export async function getActiveBrandSitemapEntries() {
  return db
    .select({ slug: brands.slug, createdAt: brands.createdAt })
    .from(brands)
    .where(eq(brands.isActive, true));
}

export async function getActiveCategorySitemapEntries() {
  return db
    .select({ slug: categories.slug, updatedAt: categories.updatedAt })
    .from(categories)
    .where(eq(categories.isActive, true));
}

/** Active Anker (or any brand) product with the lowest price — for storefront highlights. */
export async function getLowestPricedProductByBrandSlug(brandSlug: string) {
  const brandRow = await db.query.brands.findFirst({
    where: eq(brands.slug, brandSlug),
  });
  if (!brandRow) return null;
  return db.query.products.findFirst({
    where: and(eq(products.brandId, brandRow.id), eq(products.isActive, true)),
    orderBy: [asc(products.price)],
    with: { images: true, brand: true },
  });
}

export async function getProductBySlug(slug: string) {
  return db.query.products.findFirst({
    where: and(eq(products.slug, slug), eq(products.isActive, true)),
    with: {
      images: true,
      variants: {
        orderBy: (v, { asc }) => [asc(v.sortOrder), asc(v.name)],
      },
      category: true,
      brand: true,
    },
  });
}

export async function createProduct(
  data: Omit<typeof products.$inferInsert, "id" | "createdAt" | "updatedAt">
) {
  const [product] = await db.insert(products).values(data).returning();
  return product;
}

export async function updateProduct(
  id: string,
  data: Partial<typeof products.$inferInsert>
) {
  const [product] = await db
    .update(products)
    .set({ ...data, updatedAt: new Date() })
    .where(eq(products.id, id))
    .returning();
  return product;
}

/** Permanently removes a product. Order line items keep their snapshots; FKs are cleared first. */
export async function deleteProduct(id: string) {
  return db.transaction(async (tx) => {
    const [existing] = await tx
      .select({ id: products.id })
      .from(products)
      .where(eq(products.id, id));
    if (!existing) return null;

    const variants = await tx
      .select({ id: productVariants.id })
      .from(productVariants)
      .where(eq(productVariants.productId, id));
    const variantIds = variants.map((v) => v.id);

    await tx
      .update(orderItems)
      .set({ productId: null })
      .where(eq(orderItems.productId, id));
    if (variantIds.length > 0) {
      await tx
        .update(orderItems)
        .set({ variantId: null })
        .where(inArray(orderItems.variantId, variantIds));
    }

    const [product] = await tx
      .delete(products)
      .where(eq(products.id, id))
      .returning();
    return product;
  });
}
