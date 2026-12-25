import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import { ProductDetailClient } from "./ProductDetailClient";
import { ProductImages } from "./ProductImages";
import { ProductReviews, type ProductReviewItem } from "./ProductReviews";
import {
  ProductRatingSummary,
  ProductReviewStatsProvider,
} from "./ProductReviewStatsContext";
import { ProductSpecifications } from "@/components/products/ProductSpecifications";
import { ProductShortDescription } from "@/components/products/ProductShortDescription";
import { ProductWarranty } from "@/components/products/ProductWarranty";
import { parseShortDescriptionLines } from "@/lib/short-description";
import { specificationsToMarkdown, hasSpecifications } from "@/lib/specifications";
import {
  getProductBySlug,
  getProductReviewSummary,
  getApprovedReviews,
} from "@icrowd/database/queries";
import { getOrCreateShippingRates, getOrCreateStoreSettings } from "@icrowd/database";
import { whatsappDigits } from "@/lib/spin-game";
import { queryStorefront } from "@/lib/storefront-query";
import { normalizeProductImageUrl } from "@/lib/product-image-url";
import {
  SITE_NAME,
  absoluteUrl,
  buildPageMetadata,
  buildLkShippingJsonLd,
  buildProductSeoCopy,
  buildReturnPolicyJsonLd,
  serializeJsonLd,
} from "@/lib/seo";
import { buildProductTagChips, formatFreshDate, formatLkr } from "@/lib/price-list";
import { TagChips } from "@/components/seo/TagChips";

interface Props {
  params: Promise<{ slug: string }>;
}

export const revalidate = 60;

const CARD_GRADIENTS = [
  "from-sky-400 to-sky-600",
  "from-gray-700 to-gray-900",
  "from-teal-500 to-emerald-600",
  "from-rose-500 to-red-600",
  "from-orange-500 to-amber-600",
  "from-cyan-400 to-sky-600",
  "from-sky-500 to-cyan-500",
  "from-pink-500 to-rose-600",
] as const;

function productGradient(id: string): string {
  const hash = id.split("").reduce((a, c) => a + c.charCodeAt(0), 0);
  return CARD_GRADIENTS[hash % CARD_GRADIENTS.length];
}

/** Deduped per request — metadata + page share one DB round-trip. */
const getProductPageData = cache(async (slug: string) => {
  const p = await queryStorefront("product", () => getProductBySlug(slug));
  if (!p) return null;

  const [summary, reviewRows] = await Promise.all([
    getProductReviewSummary(p.id).catch(() => ({ reviewCount: 0, rating: 0 })),
    getApprovedReviews(p.id).catch(() => []),
  ]);

  const initialReviews: ProductReviewItem[] = reviewRows.map((review) => ({
    id: review.id,
    rating: review.rating,
    title: review.title,
    body: review.body,
    reviewerName: review.reviewerName,
    isVerifiedPurchase: review.isVerifiedPurchase,
    createdAt: review.createdAt.toISOString(),
    user: review.user
      ? { id: review.user.id, fullName: review.user.fullName }
      : null,
  }));

  const shortDescription = p.shortDescription ?? "";
  const description = p.description ?? "";
  const brand = p.brand
    ? { id: p.brand.id, name: p.brand.name, slug: p.brand.slug }
    : null;
  const category = p.category
    ? { id: p.category.id, name: p.category.name, slug: p.category.slug }
    : null;

  return {
    id: p.id,
    name: p.name,
    slug: p.slug,
    sku: p.sku ?? "",
    price: Number(p.price),
    stock: p.stock,
    updatedAt: p.updatedAt,
    tags: p.tags ?? [],
    shortDescription,
    description,
    warranty: p.warranty ?? "",
    brand,
    category,
    showFullDescription: Boolean(
      description.trim() && description.trim() !== shortDescription.trim(),
    ),
    specificationsMarkdown: specificationsToMarkdown(p.specifications),
    hasSpecifications: hasSpecifications(p.specifications),
    rating: summary.rating,
    reviewCount: summary.reviewCount,
    gradient: productGradient(p.id),
    images: (p.images as { id: string; url: string; altText: string | null; isPrimary: boolean; sortOrder: number }[]) ?? [],
    variants: ((p as any).variants ?? [])
      .filter((v: any) => v.isActive !== false)
      .map((v: any) => ({
        id: v.id,
        name: v.name,
        stock: v.stock ?? 0,
        price: v.price ? Number(v.price) : null,
        sku: v.sku ?? null,
        options: v.options ?? null,
        sortOrder: v.sortOrder ?? 0,
      })),
    initialReviews,
  };
});

function primaryProductImage(images: { url: string; isPrimary: boolean }[]): string | null {
  const raw = images.find((i) => i.isPrimary)?.url ?? images[0]?.url ?? null;
  return raw ? normalizeProductImageUrl(raw) : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProductPageData(slug);
  if (!product) return {};
  const { title, description } = buildProductSeoCopy({
    name: product.name,
    brandName: product.brand?.name,
    categoryName: product.category?.name,
    price: product.price,
    shortDescription: product.shortDescription,
    description: product.description,
  });
  return buildPageMetadata({
    title,
    description,
    path: `/products/${slug}`,
    image: primaryProductImage(product.images),
  });
}

function productAvailability(product: {
  stock: number;
  variants: { stock: number }[];
}): string {
  const inStock =
    product.variants.length > 0
      ? product.variants.some((v) => v.stock > 0)
      : product.stock > 0;
  return inStock
    ? "https://schema.org/InStock"
    : "https://schema.org/OutOfStock";
}

export default async function ProductDetailPage({ params }: Props) {
  const { slug } = await params;
  const product = await getProductPageData(slug);
  if (!product) notFound();

  const productUrl = absoluteUrl(`/products/${slug}`);
  // Primary image first — Google treats the first entry as the main product image.
  const imageUrls = [...product.images]
    .sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary) || a.sortOrder - b.sortOrder)
    .map((img) => absoluteUrl(normalizeProductImageUrl(img.url)));
  const [shippingRates, storeSettings] = await Promise.all([
    queryStorefront("shipping-rates", () => getOrCreateShippingRates()).catch(() => null),
    queryStorefront("store-settings", () => getOrCreateStoreSettings()).catch(() => null),
  ]);
  const waNumber = storeSettings?.whatsappEnabled ? whatsappDigits(storeSettings.whatsappNumber) : "";
  const whatsapp = waNumber ? { number: waNumber, storeName: storeSettings?.storeName || "iCrowd" } : null;
  // Prices change often; keep the declared validity short so SERP prices stay trustworthy.
  const priceValidUntil = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const productDescription =
    product.shortDescription.trim() || product.description.trim() || product.name;

  const productJsonLd: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: productDescription,
    ...(imageUrls.length ? { image: imageUrls } : {}),
    ...(product.sku ? { sku: product.sku } : {}),
    ...(product.brand
      ? { brand: { "@type": "Brand", name: product.brand.name } }
      : {}),
    ...(product.category ? { category: product.category.name } : {}),
    offers: {
      "@type": "Offer",
      url: productUrl,
      priceCurrency: "LKR",
      price: product.price.toFixed(2),
      priceValidUntil,
      itemCondition: "https://schema.org/NewCondition",
      availability: productAvailability(product),
      ...(shippingRates
        ? { shippingDetails: buildLkShippingJsonLd(Number(shippingRates.standardLkr)) }
        : {}),
      hasMerchantReturnPolicy: buildReturnPolicyJsonLd(),
      seller: {
        "@type": "Organization",
        name: SITE_NAME,
        url: absoluteUrl("/"),
      },
      areaServed: {
        "@type": "Country",
        name: "Sri Lanka",
      },
    },
    ...(product.reviewCount > 0
      ? {
          aggregateRating: {
            "@type": "AggregateRating",
            ratingValue: product.rating,
            reviewCount: product.reviewCount,
          },
        }
      : {}),
  };

  const breadcrumbItems: {
    "@type": "ListItem";
    position: number;
    name: string;
    item: string;
  }[] = [
    {
      "@type": "ListItem",
      position: 1,
      name: "Home",
      item: absoluteUrl("/"),
    },
  ];

  if (product.category) {
    breadcrumbItems.push({
      "@type": "ListItem",
      position: breadcrumbItems.length + 1,
      name: product.category.name,
      item: absoluteUrl(`/categories/${product.category.slug}`),
    });
  } else if (product.brand) {
    breadcrumbItems.push({
      "@type": "ListItem",
      position: breadcrumbItems.length + 1,
      name: product.brand.name,
      item: absoluteUrl(`/products/brands/${product.brand.slug}`),
    });
  } else {
    breadcrumbItems.push({
      "@type": "ListItem",
      position: 2,
      name: "Products",
      item: absoluteUrl("/products"),
    });
  }

  breadcrumbItems.push({
    "@type": "ListItem",
    position: breadcrumbItems.length + 1,
    name: product.name,
    item: productUrl,
  });

  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: breadcrumbItems,
  };

  const points = parseShortDescriptionLines(product.shortDescription);
  // Four points up top; a single leftover joins them instead of getting its own section.
  const topCount = points.length === 5 ? 5 : 4;
  const morePoints = points.slice(topCount);
  const hasDetails =
    product.showFullDescription || morePoints.length > 0 || product.hasSpecifications;

  return (
    <div className="bento-bg min-h-screen">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(productJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(breadcrumbJsonLd) }}
      />
      <ProductReviewStatsProvider
        productId={product.id}
        initialRating={product.rating}
        initialReviewCount={product.reviewCount}
      >
      <div className="max-w-[1400px] mx-auto px-3 sm:px-5 lg:px-8 py-6">

        {/* Breadcrumb */}
        <nav className="flex items-center gap-1.5 text-xs text-gray-400 mb-5">
          <Link href="/" className="hover:text-gray-700 transition-colors">Home</Link>
          <ChevronRight className="w-3 h-3" />
          {product.category ? (
            <>
              <Link
                href={`/categories/${product.category.slug}`}
                className="hover:text-gray-700 transition-colors"
              >
                {product.category.name}
              </Link>
              <ChevronRight className="w-3 h-3" />
            </>
          ) : product.brand ? (
            <>
              <Link
                href={`/products/brands/${product.brand.slug}`}
                className="hover:text-gray-700 transition-colors"
              >
                {product.brand.name}
              </Link>
              <ChevronRight className="w-3 h-3" />
            </>
          ) : (
            <>
              <Link href="/products" className="hover:text-gray-700 transition-colors">Products</Link>
              <ChevronRight className="w-3 h-3" />
            </>
          )}
          <span className="text-gray-700 font-medium line-clamp-1">{product.name}</span>
        </nav>

        {/* ── Top section: image + info ─────────────────────────────────── */}
        <section className="mb-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="min-w-0 self-start lg:sticky lg:top-24">
            <ProductImages
              images={product.images}
              productName={product.name}
              gradient={product.gradient}
            />
          </div>

          <div className="bento-card flex min-w-0 flex-col gap-5 p-5 sm:p-7">

            {/* Stock (base SKU only — variant stock is in the buy box) */}
            {product.variants.length === 0 &&
              (product.stock > 0 && product.stock <= 5 ? (
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-bold text-amber-700 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-full">
                    Only {product.stock} left
                  </span>
                </div>
              ) : product.stock === 0 ? (
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-bold text-rose-700 bg-rose-50 border border-rose-200 px-2.5 py-1 rounded-full">
                    Out of Stock
                  </span>
                </div>
              ) : null)}

            {/* Name + brand */}
            <div>
              {product.brand && (
                <Link
                  href={`/products/brands/${product.brand.slug}`}
                  className="text-xs font-semibold uppercase tracking-wide text-sky-700 hover:text-sky-900"
                >
                  {product.brand.name}
                </Link>
              )}
              <h1 className="text-2xl sm:text-3xl font-black text-gray-900 leading-tight mt-1">
                {product.name}
              </h1>

              <ProductRatingSummary />

              <p className="mt-2 text-xs text-gray-500">
                Price in Sri Lanka · Island-wide delivery · Pickup in Kandy, Kottawa &amp; Matara
              </p>
              <p className="mt-1 text-xs text-gray-400">
                {product.name} is available in Sri Lanka for {formatLkr(product.price)}, updated
                on {formatFreshDate(product.updatedAt)}.
              </p>
            </div>

            <ProductDetailClient
              whatsapp={whatsapp}
              product={{
                id: product.id,
                name: product.name,
                price: product.price,
                stock: product.stock,
                variants: product.variants,
                primaryImageUrl: (() => {
                  const raw =
                    product.images.find((i) => i.isPrimary)?.url ?? product.images[0]?.url ?? null;
                  return raw ? normalizeProductImageUrl(raw) : null;
                })(),
              }}
            >
              <ProductWarranty text={product.warranty} />
            </ProductDetailClient>

            <ProductShortDescription text={points.slice(0, topCount).join("\n")} />

            {hasDetails && (
              <a
                href="#details"
                className="inline-flex items-center gap-1 self-start text-sm font-semibold text-sky-700 hover:text-sky-900"
              >
                See full details
                <ChevronDown className="h-4 w-4" aria-hidden />
              </a>
            )}

            <TagChips
              tags={buildProductTagChips({
                tags: product.tags,
                brand: product.brand,
                category: product.category,
              })}
            />
          </div>
        </section>

        {/* ── Description, remaining points, specifications ───────────────── */}
        {hasDetails && (
          <div id="details" className="flex scroll-mt-24 flex-col gap-4">
            {product.showFullDescription && (
              <section className="bento-card p-5 sm:p-8">
                <h2 className="text-xl font-black uppercase tracking-wide text-gray-900">Description</h2>
                <p className="mt-4 max-w-3xl whitespace-pre-line text-base leading-7 text-gray-700">
                  {product.description.trim()}
                </p>
              </section>
            )}

            {morePoints.length > 0 && (
              <section className="bento-card p-5 sm:p-8">
                <h2 className="text-xl font-black uppercase tracking-wide text-gray-900">More highlights</h2>
                <ul className="mt-4 list-disc gap-x-10 pl-5 text-sm leading-relaxed text-gray-700 sm:columns-2">
                  {morePoints.map((point, i) => (
                    <li key={i} className="mb-3 break-inside-avoid">
                      {point}
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {product.hasSpecifications && (
              <ProductSpecifications markdown={product.specificationsMarkdown} />
            )}
          </div>
        )}

        {/* ── Reviews ─────────────────────────────────────────────────────── */}
        <ProductReviews productId={product.id} initialReviews={product.initialReviews} />

      </div>
      </ProductReviewStatsProvider>
    </div>
  );
}
