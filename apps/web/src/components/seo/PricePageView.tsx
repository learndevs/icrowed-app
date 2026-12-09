import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ChevronRight, ShieldCheck, Store, Truck } from "lucide-react";
import { getOrCreateStoreSettings } from "@icrowd/database";
import { getProductsForPricePage, getReviewSummariesForProducts, type PricePageRow } from "@icrowd/database/queries";
import { queryStorefront } from "@/lib/storefront-query";
import { mapProductToCardData } from "@/lib/product-card-map";
import { absoluteUrl, buildFaqJsonLd, buildPageMetadata, serializeJsonLd } from "@/lib/seo";
import { buildBudgetTiers, buildPriceListData, formatLkr } from "@/lib/price-list";
import { fillPlaceholders, pricePagePath } from "@/lib/price-pages";
import { whatsappDigits } from "@/lib/spin-game";
import { isLocalProductUploadUrl } from "@/lib/product-image-url";
import { BudgetShelf } from "@/components/seo/BudgetShelf";
import { SeoFaqBlock } from "@/components/seo/SeoFaqBlock";
import { TopSellingProductCard } from "@/components/home/TopSellingProductCard";
import { WhatsAppIcon } from "@/components/layout/WhatsAppButton";

export function buildPricePageMetadata(page: PricePageRow): Metadata {
  const monthYear = new Date().toLocaleDateString("en-US", { month: "long", year: "numeric" });
  return buildPageMetadata({
    title: `${page.title} — ${monthYear}`,
    description: page.metaDescription ?? page.intro ?? page.title,
    path: pricePagePath(page.slug),
  });
}

function StockPill({ stock }: { stock: number }) {
  if (stock <= 0) return <span className="rounded-full bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-600">Out of stock</span>;
  if (stock <= 5) return <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-700">Only {stock} left</span>;
  return <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">In stock</span>;
}

/** Shared modern template for every "price in Sri Lanka" page. Prices and stock are always live from the catalogue. */
export async function PricePageView({ page }: { page: PricePageRow }) {
  const path = pricePagePath(page.slug);
  const [dbProducts, settings] = await Promise.all([
    queryStorefront(`price-page-${page.slug}`, () => getProductsForPricePage(page)).catch(() => []),
    queryStorefront("store-settings", () => getOrCreateStoreSettings()).catch(() => null),
  ]);
  const reviewSummaries = await getReviewSummariesForProducts(dbProducts.map((p) => p.id)).catch(
    () => new Map<string, { rating: number; reviewCount: number }>(),
  );

  const products = dbProducts
    .map((p) => mapProductToCardData(p, { reviewStats: reviewSummaries.get(p.id) }))
    .sort((a, b) => a.price - b.price);
  const priceList = buildPriceListData(dbProducts, { limit: 100 });
  const budgetTiers = buildBudgetTiers(products.map((p) => p.price));
  const popular = [...products].sort((a, b) => Number(b.isFeatured ?? 0) - Number(a.isFeatured ?? 0) || b.price - a.price).slice(0, 4);
  const inStock = products.filter((p) => p.stock > 0).length;
  const month = new Date().toLocaleDateString("en-US", { month: "long", year: "numeric" });

  const vars = {
    min: priceList ? formatLkr(priceList.priceMin) : "",
    max: priceList ? formatLkr(priceList.priceMax) : "",
    count: String(products.length),
    month,
  };
  const fill = (t: string) => fillPlaceholders(t, vars);
  // FAQs quoting live prices make no sense when nothing matches, so they are dropped then.
  const faqs = page.faqs
    .filter((f) => priceList || !/\{(min|max|count)\}/.test(f.question + f.answer))
    .map((f) => ({ question: fill(f.question), answer: fill(f.answer) }));

  const budgetBase = page.categorySlug
    ? `/categories/${page.categorySlug}`
    : page.brandSlug
      ? `/products/brands/${page.brandSlug}`
      : "/products";
  const waNumber = settings?.whatsappEnabled ? whatsappDigits(settings.whatsappNumber) : "";
  const waText = `Hi ${settings?.storeName || "iCrowd"}! I have a question about ${page.title}: ${absoluteUrl(path)}`;

  const itemListJsonLd = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: `${page.title} — iCrowd`,
    numberOfItems: products.length,
    itemListElement: products.slice(0, 30).map((p, i) => ({
      "@type": "ListItem",
      position: i + 1,
      url: absoluteUrl(`/products/${p.slug}`),
      name: p.name,
    })),
  };
  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: absoluteUrl("/") },
      { "@type": "ListItem", position: 2, name: "Price guides", item: absoluteUrl("/prices") },
      { "@type": "ListItem", position: 3, name: page.title, item: absoluteUrl(path) },
    ],
  };

  const jump = [
    ["price-list", "Price list"],
    ...(budgetTiers.length ? [["budget", "By budget"]] : []),
    ...(popular.length ? [["popular", "Popular"]] : []),
    ...(faqs.length ? [["faq", "FAQ"]] : []),
  ];

  return (
    <div className="min-h-[60vh] bg-white">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(itemListJsonLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(breadcrumbJsonLd) }} />
      {faqs.length > 0 && (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(buildFaqJsonLd(faqs)) }} />
      )}

      {/* Hero */}
      <header className="relative overflow-hidden border-b border-zinc-100 bg-gradient-to-b from-sky-50/70 to-white">
        <span className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-sky-200/40 blur-3xl" aria-hidden />
        <div className="relative mx-auto max-w-[1100px] px-4 pb-8 pt-6 sm:px-5 lg:px-8">
          <nav className="mb-6 flex items-center gap-1.5 text-xs text-zinc-400">
            <Link href="/" className="hover:text-zinc-700">Home</Link>
            <ChevronRight className="h-3 w-3" />
            <Link href="/prices" className="hover:text-zinc-700">Price guides</Link>
            <ChevronRight className="h-3 w-3" />
            <span className="font-medium text-zinc-700">{page.title}</span>
          </nav>

          <p className="pp-in inline-flex items-center gap-2 rounded-full border border-sky-200 bg-white px-3 py-1 text-xs font-medium text-sky-700">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-sky-300 opacity-70 motion-reduce:animate-none" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-sky-400" />
            </span>
            Live prices · checked {priceList?.asOfDate ?? month}
          </p>
          <h1 className="pp-in mt-4 text-3xl font-black tracking-tight text-zinc-900 sm:text-5xl" style={{ animationDelay: "60ms" }}>
            {page.title}
            <span className="mt-1 block text-lg font-bold text-sky-600 sm:text-2xl">{month}</span>
          </h1>
          {page.intro && (
            <p className="pp-in mt-4 max-w-2xl text-base leading-relaxed text-zinc-600" style={{ animationDelay: "120ms" }}>
              {fill(page.intro)}
            </p>
          )}

          <ul className="pp-in mt-6 flex flex-wrap gap-2 text-sm" style={{ animationDelay: "180ms" }}>
            {priceList && (
              <li className="rounded-full bg-zinc-900 px-4 py-2 font-semibold text-white">From {formatLkr(priceList.priceMin)}</li>
            )}
            <li className="rounded-full border border-zinc-200 bg-white px-4 py-2 font-medium text-zinc-700">
              {products.length} {products.length === 1 ? "model" : "models"}
            </li>
            {products.length > 0 && (
              <li className="rounded-full border border-zinc-200 bg-white px-4 py-2 font-medium text-zinc-700">{inStock} in stock</li>
            )}
            <li className="rounded-full border border-zinc-200 bg-white px-4 py-2 font-medium text-zinc-700">Island-wide delivery</li>
          </ul>
        </div>
      </header>

      {/* Jump bar */}
      <nav className="sticky top-0 z-20 border-b border-zinc-100 bg-white/85 backdrop-blur-md" aria-label="On this page">
        <div className="mx-auto flex max-w-[1100px] gap-1 overflow-x-auto px-4 py-2 sm:px-5 lg:px-8">
          {jump.map(([id, label]) => (
            <a key={id} href={`#${id}`} className="shrink-0 rounded-full px-3.5 py-1.5 text-sm font-medium text-zinc-600 transition-colors hover:bg-sky-50 hover:text-sky-700">
              {label}
            </a>
          ))}
        </div>
      </nav>

      <div className="mx-auto max-w-[1100px] space-y-12 px-4 py-10 sm:px-5 lg:px-8">
        {/* Price list */}
        <section id="price-list" className="scroll-mt-16">
          <h2 className="text-xl font-black tracking-tight text-zinc-900 sm:text-2xl">
            {page.title.replace(/ in Sri Lanka$/i, "")} list
          </h2>
          <p className="mt-1 text-xs text-zinc-500">All prices in LKR, lowest first. Tap a model for full details.</p>
          {products.length === 0 ? (
            <p className="mt-5 rounded-3xl border border-dashed border-zinc-200 p-10 text-center text-sm text-zinc-500">
              These models are restocking.{" "}
              <Link href={budgetBase} className="font-semibold text-sky-700 hover:underline">Browse what&apos;s available</Link>
              {waNumber && " or ask us on WhatsApp for the next arrival."}
            </p>
          ) : (
            <ul className="mt-5 divide-y divide-zinc-100 overflow-hidden rounded-3xl border border-zinc-200">
              {products.map((p) => (
                <li key={p.id} className="pp-reveal">
                  <Link href={`/products/${p.slug}`} className="group flex items-center gap-4 px-4 py-3 transition-colors hover:bg-sky-50/60 sm:px-5">
                    <span className="relative h-14 w-14 shrink-0 overflow-hidden rounded-2xl bg-zinc-50">
                      {p.imageUrl && <Image src={p.imageUrl} alt="" fill sizes="56px" unoptimized={isLocalProductUploadUrl(p.imageUrl)} className="object-contain p-1.5" />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-zinc-900 group-hover:text-sky-700 sm:text-base">{p.name}</span>
                      <span className="mt-1 flex items-center gap-2">
                        <StockPill stock={p.stock} />
                        {p.comparePrice && p.comparePrice > p.price && (
                          <span className="text-[11px] text-zinc-400 line-through">{formatLkr(p.comparePrice)}</span>
                        )}
                      </span>
                    </span>
                    <span className="shrink-0 text-right text-sm font-black text-zinc-900 sm:text-base">{formatLkr(p.price)}</span>
                    <ChevronRight className="h-4 w-4 shrink-0 text-zinc-300 transition-transform group-hover:translate-x-0.5 group-hover:text-sky-600" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        {budgetTiers.length > 0 && (
          <section id="budget" className="pp-reveal scroll-mt-16">
            <BudgetShelf tiers={budgetTiers} basePath={budgetBase} />
          </section>
        )}

        {popular.length > 0 && (
          <section id="popular" className="pp-reveal scroll-mt-16">
            <h2 className="mb-4 text-xl font-black tracking-tight text-zinc-900 sm:text-2xl">Popular models</h2>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              {popular.map((p) => (
                <TopSellingProductCard key={p.id} product={p} />
              ))}
            </div>
          </section>
        )}

        {/* Trust strip */}
        <ul className="pp-reveal grid gap-3 sm:grid-cols-3">
          {[
            [ShieldCheck, "Genuine, with warranty", "Sourced through authorised channels."],
            [Truck, "Island-wide delivery", "To every district in Sri Lanka."],
            [Store, "Pick up in store", "Kandy, Kottawa and Matara."],
          ].map(([Icon, title, text]) => {
            const I = Icon as typeof ShieldCheck;
            return (
              <li key={title as string} className="flex items-start gap-3 rounded-2xl bg-zinc-50 p-4">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0c4a6e]">
                  <I className="h-5 w-5 text-sky-200" />
                </span>
                <span>
                  <span className="block text-sm font-bold text-zinc-900">{title as string}</span>
                  <span className="block text-xs text-zinc-500">{text as string}</span>
                </span>
              </li>
            );
          })}
        </ul>

        {page.sections.map((s) => (
          <section key={s.heading} className="pp-reveal">
            <h2 className="mb-2 text-xl font-black tracking-tight text-zinc-900">{fill(s.heading)}</h2>
            <p className="max-w-3xl whitespace-pre-line text-sm leading-relaxed text-zinc-600 sm:text-base">{fill(s.body)}</p>
          </section>
        ))}

        {faqs.length > 0 && (
          <section id="faq" className="pp-reveal scroll-mt-16">
            <SeoFaqBlock faqs={faqs} />
          </section>
        )}

        {waNumber && (
          <a
            href={`https://wa.me/${waNumber}?text=${encodeURIComponent(waText)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="pp-reveal group flex items-center gap-3 rounded-2xl border border-zinc-200 px-5 py-4 transition-colors hover:border-[#25d366]/60 hover:bg-[#25d366]/[0.06]"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#25d366]/10 text-[#128c7e] transition-colors group-hover:bg-[#25d366] group-hover:text-white">
              <WhatsAppIcon className="h-5 w-5" />
            </span>
            <span className="flex-1">
              <span className="block text-sm font-semibold text-zinc-900">Not sure which model to pick?</span>
              <span className="block text-xs text-zinc-500">Chat with us on WhatsApp. We usually reply within minutes.</span>
            </span>
            <ChevronRight className="h-4 w-4 text-zinc-400" />
          </a>
        )}

        <section className="pp-reveal rounded-3xl bg-zinc-50 p-6">
          <h2 className="mb-3 text-lg font-bold text-zinc-900">More to explore</h2>
          <div className="flex flex-wrap gap-2">
            {page.relatedLinks.map((l) => (
              <Link key={l.href} href={l.href} className="rounded-full border border-zinc-200 bg-white px-4 py-2 text-sm font-medium text-zinc-700 transition-colors hover:border-sky-300 hover:text-sky-700">
                {l.label}
              </Link>
            ))}
            <Link href="/prices" className="rounded-full bg-zinc-900 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-sky-700">
              All price guides
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
