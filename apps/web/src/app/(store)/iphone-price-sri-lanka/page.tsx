import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPricePageBySlug } from "@icrowd/database/queries";
import { queryStorefront } from "@/lib/storefront-query";
import { LEGACY_PRICE_SLUG } from "@/lib/price-pages";
import { PricePageView, buildPricePageMetadata } from "@/components/seo/PricePageView";

export const revalidate = 3600;

/** Original URL, now driven by the "iphone-price-sri-lanka" row in Admin → Price Pages. */
async function load() {
  const page = await queryStorefront("price-page-row-iphone", () => getPricePageBySlug(LEGACY_PRICE_SLUG)).catch(() => null);
  return page?.isPublished ? page : null;
}

export async function generateMetadata(): Promise<Metadata> {
  const page = await load();
  return page ? buildPricePageMetadata(page) : {};
}

export default async function IphonePriceSriLankaPage() {
  const page = await load();
  if (!page) notFound();
  return <PricePageView page={page} />;
}
