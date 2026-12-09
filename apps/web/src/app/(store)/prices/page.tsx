import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, ChevronRight } from "lucide-react";
import { getPublishedPricePages } from "@icrowd/database/queries";
import { queryStorefront } from "@/lib/storefront-query";
import { buildPageMetadata } from "@/lib/seo";
import { pricePagePath } from "@/lib/price-pages";

export const revalidate = 3600;

export const metadata: Metadata = buildPageMetadata({
  title: "Price Guides — Phones, Drones & Audio in Sri Lanka",
  description:
    "Live price guides for iPhones, DJI drones, earbuds, power banks, chargers and speakers in Sri Lanka, updated from iCrowd's catalogue.",
  path: "/prices",
});

export default async function PricesHubPage() {
  const pages = await queryStorefront("price-pages-hub", () => getPublishedPricePages()).catch(() => []);
  const month = new Date().toLocaleDateString("en-US", { month: "long", year: "numeric" });

  return (
    <div className="min-h-[60vh] bg-white">
      <header className="border-b border-zinc-100 bg-gradient-to-b from-sky-50/70 to-white">
        <div className="mx-auto max-w-[1100px] px-4 pb-10 pt-6 sm:px-5 lg:px-8">
          <nav className="mb-6 flex items-center gap-1.5 text-xs text-zinc-400">
            <Link href="/" className="hover:text-zinc-700">Home</Link>
            <ChevronRight className="h-3 w-3" />
            <span className="font-medium text-zinc-700">Price guides</span>
          </nav>
          <h1 className="pp-in text-3xl font-black tracking-tight text-zinc-900 sm:text-5xl">
            Price guides
            <span className="mt-1 block text-lg font-bold text-sky-600 sm:text-2xl">{month}</span>
          </h1>
          <p className="pp-in mt-4 max-w-2xl text-base text-zinc-600" style={{ animationDelay: "80ms" }}>
            Live prices in Sri Lanka for everything we sell, straight from our catalogue.
          </p>
        </div>
      </header>
      <div className="mx-auto max-w-[1100px] px-4 py-10 sm:px-5 lg:px-8">
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {pages.map((p) => (
            <li key={p.id} className="pp-reveal">
              <Link
                href={pricePagePath(p.slug)}
                className="group flex h-full flex-col rounded-3xl border border-zinc-200 p-6 transition-[border-color,transform,box-shadow] duration-300 hover:-translate-y-0.5 hover:border-sky-300 hover:shadow-[0_12px_32px_-12px_rgba(2,132,199,0.35)]"
              >
                <span className="flex items-start justify-between gap-3">
                  <span className="text-lg font-black leading-tight tracking-tight text-zinc-900 group-hover:text-sky-700">{p.title}</span>
                  <ArrowUpRight className="h-5 w-5 shrink-0 text-zinc-300 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-sky-600" />
                </span>
                {p.intro && <span className="mt-2 line-clamp-2 text-sm text-zinc-500">{p.intro}</span>}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
