import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { getPricePageBySlug } from "@icrowd/database/queries";
import { queryStorefront } from "@/lib/storefront-query";
import { LEGACY_PRICE_SLUG, pricePagePath } from "@/lib/price-pages";
import { PricePageView, buildPricePageMetadata } from "@/components/seo/PricePageView";

export const revalidate = 3600;

type Props = { params: Promise<{ slug: string }> };

async function load(slug: string) {
  const page = await queryStorefront(`price-page-row-${slug}`, () => getPricePageBySlug(slug)).catch(() => null);
  return page?.isPublished ? page : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const page = await load((await params).slug);
  return page ? buildPricePageMetadata(page) : {};
}

export default async function PricePage({ params }: Props) {
  const { slug } = await params;
  // The iPhone page keeps its original, already-ranked URL.
  if (slug === LEGACY_PRICE_SLUG) permanentRedirect(pricePagePath(slug));
  const page = await load(slug);
  if (!page) notFound();
  return <PricePageView page={page} />;
}
