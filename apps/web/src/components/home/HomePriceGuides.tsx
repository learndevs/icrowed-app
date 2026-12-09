import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { getHomePricePages, getProductsForPricePage } from "@icrowd/database/queries";
import { queryStorefront } from "@/lib/storefront-query";
import { mapProductToCardData } from "@/lib/product-card-map";
import { formatLkr } from "@/lib/price-list";
import { pricePagePath } from "@/lib/price-pages";
import { cn } from "@/lib/utils";
import { isLocalProductUploadUrl } from "@/lib/product-image-url";

// Bento rhythm on 4 columns: 5 guides + the "all guides" tile fill 4×3 with no gaps.
const SHAPES = ["col-span-2 row-span-2", "row-span-2", "", "", "col-span-2", ""];

/** "iPhone Price in Sri Lanka" → "iPhone" */
const shortName = (title: string) => title.replace(/\s*price\s+in\s+sri\s+lanka\s*$/i, "").trim() || title;

/** Home page entry to the price guides. Prices, counts and fallback photos come live from the catalogue. */
export async function HomePriceGuides() {
  const pages = await queryStorefront("home-price-guides", () => getHomePricePages(6)).catch(() => []);
  const cards = (
    await Promise.all(
      pages.map(async (page) => {
        const rows = await queryStorefront(`price-page-${page.slug}`, () => getProductsForPricePage(page)).catch(() => []);
        const products = rows.map((p) => mapProductToCardData(p)).filter((p) => p.price > 0);
        if (!products.length) return null;
        const flagship = [...products].sort((a, b) => b.price - a.price).find((p) => p.imageUrl);
        return {
          page,
          count: products.length,
          from: Math.min(...products.map((p) => p.price)),
          image: page.imageUrl || flagship?.imageUrl || null,
          isUpload: Boolean(page.imageUrl),
        };
      }),
    )
  ).filter((c) => c !== null);
  if (!cards.length) return null;

  const month = new Date().toLocaleDateString("en-US", { month: "long", year: "numeric" });

  return (
    <section className="bg-gradient-to-b from-white via-sky-50/60 to-white py-12 sm:py-16" aria-labelledby="price-guides-heading">
      <div className="mx-auto max-w-[1400px] px-4 sm:px-5 lg:px-8">
        <div className="mb-8 flex flex-col items-center text-center sm:mb-10">
          <p className="inline-flex items-center gap-2 rounded-full border border-sky-200 bg-white px-3 py-1 text-xs font-bold uppercase tracking-[0.18em] text-sky-700">
            <span className="relative flex h-2 w-2" aria-hidden>
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-sky-300 opacity-75 motion-reduce:animate-none" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-sky-400" />
            </span>
            Live prices · {month}
          </p>
          <h2 id="price-guides-heading" className="type-section-heading mt-3 text-zinc-900">
            Price guides
          </h2>
          <p className="mt-2 max-w-md text-sm text-zinc-500">
            What everything costs in Sri Lanka right now, straight from our shelves.
          </p>
        </div>

        <ul className="grid grid-flow-dense grid-cols-2 auto-rows-[160px] gap-3 sm:auto-rows-[200px] sm:gap-4 lg:grid-cols-4 lg:auto-rows-[210px]">
          {cards.map(({ page, count, from, image, isUpload }, i) => {
            const big = i === 0;
            return (
              <li key={page.id} className={cn("pp-reveal", SHAPES[i % SHAPES.length])}>
                <Link
                  href={pricePagePath(page.slug)}
                  className="group relative flex h-full flex-col justify-end overflow-hidden rounded-3xl bg-gradient-to-br from-sky-100 via-white to-indigo-100 ring-1 ring-zinc-200/70 transition-shadow duration-500 hover:shadow-[0_24px_48px_-20px_rgba(2,132,199,0.45)]"
                >
                  {image && (
                    <Image
                      src={image}
                      alt=""
                      fill
                      sizes={big ? "(min-width: 1024px) 50vw, 100vw" : "(min-width: 1024px) 25vw, 50vw"}
                      unoptimized={isLocalProductUploadUrl(image)}
                      className={cn(
                        "transition-transform duration-700 ease-out group-hover:scale-[1.06]",
                        isUpload ? "object-cover" : "object-contain p-6 pb-20 sm:p-8 sm:pb-24",
                      )}
                    />
                  )}
                  {/* Readable text over any photo */}
                  <span className="absolute inset-0 bg-gradient-to-t from-zinc-950/80 via-zinc-950/10 to-transparent" aria-hidden />
                  <span className="absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-full bg-white/85 text-zinc-900 backdrop-blur transition-[transform,background-color,color] duration-300 group-hover:rotate-45 group-hover:bg-sky-500 group-hover:text-white">
                    <ArrowUpRight className="h-4 w-4" />
                  </span>
                  <span className="relative p-4 text-white sm:p-5">
                    <span className="mb-2 inline-flex items-center rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-semibold backdrop-blur-md sm:text-xs">
                      From {formatLkr(from)}
                    </span>
                    <span className={cn("block font-black leading-tight tracking-tight", big ? "text-2xl sm:text-4xl" : "text-base sm:text-xl")}>
                      {shortName(page.title)}
                    </span>
                    <span className="mt-0.5 block text-xs text-white/70">
                      {count} {count === 1 ? "model" : "models"} · price in Sri Lanka
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
          <li className="pp-reveal col-span-2">
            <Link
              href="/prices"
              className="group relative flex h-full flex-col justify-between overflow-hidden rounded-3xl bg-[#0c4a6e] p-5 text-white sm:p-6"
            >
              <span className="bento-blob absolute -right-10 -top-10 h-40 w-40 rounded-full bg-sky-400/40 blur-2xl" aria-hidden />
              <span className="bento-blob bento-blob-2 absolute -bottom-12 -left-8 h-36 w-36 rounded-full bg-indigo-400/30 blur-2xl" aria-hidden />
              <span className="relative text-xs font-bold uppercase tracking-[0.2em] text-sky-200">Compare before you buy</span>
              <span className="relative">
                <span className="block text-xl font-extrabold leading-tight sm:text-2xl">All price guides</span>
                <span className="mt-3 inline-flex items-center gap-1 text-sm font-semibold">
                  Browse every guide
                  <ArrowUpRight className="h-4 w-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                </span>
              </span>
            </Link>
          </li>
        </ul>
      </div>
    </section>
  );
}
