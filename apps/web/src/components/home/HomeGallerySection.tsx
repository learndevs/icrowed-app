"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, MapPin } from "lucide-react";
import { cn } from "@/lib/utils";

export type GalleryPhoto = { id: string; imageUrl: string; caption: string | null };

// Bento rhythm, repeats every 6 photos. On a 4-column desktop grid one cycle + the CTA tile fills 4×3 with no gaps.
const SHAPES = ["col-span-2 row-span-2", "lg:row-span-2", "", "", "col-span-2", ""];
const CTA_AFTER = 2;

/** Mouse-follow spotlight: the CSS reads --mx / --my. */
function spotlight(e: React.PointerEvent<HTMLElement>) {
  const r = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty("--mx", `${e.clientX - r.left}px`);
  e.currentTarget.style.setProperty("--my", `${e.clientY - r.top}px`);
}

export function HomeGallerySection({ photos }: { photos: GalleryPhoto[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setInView(true);
          io.disconnect();
        }
      },
      { threshold: 0.15 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const tiles: ({ kind: "photo"; photo: GalleryPhoto; n: number } | { kind: "cta" })[] = [];
  photos.forEach((photo, n) => {
    tiles.push({ kind: "photo", photo, n });
    if (n === CTA_AFTER || (photos.length <= CTA_AFTER && n === photos.length - 1)) tiles.push({ kind: "cta" });
  });

  return (
    <section className="bg-white py-12 sm:py-16" aria-labelledby="gallery-heading">
      <div className="mx-auto max-w-[1400px] px-4 sm:px-5 lg:px-8">
        <div className="mb-8 flex flex-col items-center text-center sm:mb-10">
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-sky-700">Inside iCrowd</p>
          <h2 id="gallery-heading" className="type-section-heading mt-2 text-zinc-900">
            Visit our store
          </h2>
          <p className="mt-2 max-w-md text-sm text-zinc-500">
            Real devices, real people. Drop in, try before you buy and get expert advice.
          </p>
        </div>

        <div
          ref={ref}
          className={cn(
            "grid grid-flow-dense grid-cols-2 gap-3 auto-rows-[150px] sm:gap-4 sm:auto-rows-[200px] lg:grid-cols-4 lg:auto-rows-[220px]",
            inView && "bento-in",
          )}
        >
          {tiles.map((t, i) =>
            t.kind === "cta" ? (
              <Link
                key="cta"
                href="/locations"
                onPointerMove={spotlight}
                style={{ transitionDelay: `${i * 80}ms` }}
                className="bento-tile group relative flex flex-col justify-between overflow-hidden rounded-3xl bg-[#0c4a6e] p-5 text-white sm:p-6"
              >
                <span className="bento-blob absolute -right-10 -top-10 h-40 w-40 rounded-full bg-sky-400/40 blur-2xl" aria-hidden />
                <span className="bento-blob bento-blob-2 absolute -bottom-12 -left-8 h-36 w-36 rounded-full bg-pink-500/30 blur-2xl" aria-hidden />
                <MapPin className="relative h-6 w-6 text-sky-200" />
                <span className="relative">
                  <span className="block text-lg font-extrabold leading-tight sm:text-xl">Come say hi</span>
                  <span className="mt-1 hidden text-xs text-sky-100/80 sm:block">Try the latest phones, drones &amp; earbuds in person.</span>
                  <span className="mt-3 inline-flex items-center gap-1 text-sm font-semibold">
                    Find our store
                    <ArrowUpRight className="h-4 w-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                  </span>
                </span>
              </Link>
            ) : (
              <figure
                key={t.photo.id}
                onPointerMove={spotlight}
                style={{ transitionDelay: `${i * 80}ms` }}
                className={cn("bento-tile group relative overflow-hidden rounded-3xl bg-zinc-100", SHAPES[t.n % SHAPES.length])}
              >
                <Image
                  src={t.photo.imageUrl}
                  alt={t.photo.caption || "Inside the iCrowd store"}
                  fill
                  sizes={t.n % SHAPES.length === 0 ? "(min-width: 1024px) 50vw, 100vw" : "(min-width: 1024px) 25vw, 50vw"}
                  className="bento-img object-cover"
                />
                {t.photo.caption && (
                  <figcaption className="bento-cap absolute inset-x-3 bottom-3 rounded-2xl bg-white/80 px-3 py-2 text-xs font-semibold text-zinc-900 backdrop-blur-md sm:text-sm">
                    {t.photo.caption}
                  </figcaption>
                )}
              </figure>
            ),
          )}
        </div>
      </div>
    </section>
  );
}
