import Link from "next/link";

type Brand = { id: string; name: string; slug: string };

/** Each copy of the list must be wider than the screen or the loop shows a gap. */
const MIN_ITEMS_PER_COPY = 12;

function BrandRow({ brands, hidden }: { brands: Brand[]; hidden?: boolean }) {
  return (
    <ul className="flex shrink-0 items-center" aria-hidden={hidden || undefined}>
      {brands.map((b, i) => (
        <li key={`${b.id}-${i}`} className="flex items-center">
          <Link
            href={`/products/brands/${b.slug}`}
            tabIndex={hidden ? -1 : undefined}
            className="brand-name relative px-6 py-3 text-[28px] font-semibold tracking-[-0.02em] sm:px-9 sm:text-[40px] lg:text-[48px]"
          >
            {b.name}
          </Link>
          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-zinc-300" aria-hidden />
        </li>
      ))}
    </ul>
  );
}

export function HomeBrandMarquee({ brands }: { brands: Brand[] }) {
  const copies = Math.ceil(MIN_ITEMS_PER_COPY / brands.length);
  const row = Array.from({ length: copies }, () => brands).flat();

  return (
    <section className="brand-marquee-section bg-white py-8 sm:py-12" aria-label="Our brands">
      <div
        className="brand-marquee"
        style={{ ["--marquee-duration" as string]: `${row.length * 3.2}s` }}
      >
        <div className="brand-track">
          <BrandRow brands={row} />
          <BrandRow brands={row} hidden />
        </div>
      </div>
    </section>
  );
}
