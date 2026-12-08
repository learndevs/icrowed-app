"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, ArrowRight, ArrowUpRight } from "lucide-react";
import { normalizeProductImageUrl } from "@/lib/product-image-url";
import { isDarkBg } from "@/lib/hero-slides";
import { cn } from "@/lib/utils";

export type HeroSlide = {
  id: string;
  title: string;
  tagline: string | null;
  priceText: string | null;
  chip1: string | null;
  chip2: string | null;
  ctaLabel: string | null;
  linkUrl: string | null;
  imageUrl: string | null;
  bgColor: string;
  taglineColor: string | null;
  titleColor: string | null;
  buttonColor: string | null;
};

const INTERVAL_MS = 6000;

export function HomeHeroCarousel({ slides }: { slides: HeroSlide[] }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const touchX = useRef<number | null>(null);
  const count = slides.length;

  const go = useCallback((n: number) => setIndex((n + count) % count), [count]);

  useEffect(() => {
    if (paused || count < 2) return;
    const t = window.setTimeout(() => go(index + 1), INTERVAL_MS);
    return () => window.clearTimeout(t);
  }, [index, paused, count, go]);

  if (count === 0) return null;
  const s = slides[index];
  const dark = isDarkBg(s.bgColor);
  const img = normalizeProductImageUrl(s.imageUrl);
  const href = s.linkUrl || "/products";

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Featured products"
      className="hero-carousel relative overflow-hidden sm:rounded-[2rem] sm:shadow-[0_8px_32px_rgba(0,0,0,0.08)] transition-colors duration-700"
      style={{ backgroundColor: s.bgColor }}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      onTouchStart={(e) => { touchX.current = e.touches[0].clientX; }}
      onTouchEnd={(e) => {
        if (touchX.current == null) return;
        const dx = e.changedTouches[0].clientX - touchX.current;
        if (Math.abs(dx) > 40) go(index + (dx < 0 ? 1 : -1));
        touchX.current = null;
      }}
    >
      {/* Giant faded model name behind everything */}
      <p
        key={`bg-${s.id}`}
        aria-hidden="true"
        className={cn(
          "hero-in-fade pointer-events-none select-none absolute inset-x-0 top-6 sm:top-4 text-center font-black tracking-tighter leading-none whitespace-nowrap",
          "text-[22vw] sm:text-[15vw] lg:text-[11rem]",
          dark ? "text-white/[0.06]" : "text-black/[0.05]",
        )}
      >
        {s.title}
      </p>

      <div className="relative grid grid-cols-1 md:grid-cols-2 items-center gap-6 md:gap-10 px-5 sm:px-10 lg:px-14 pt-8 pb-6 md:py-14 min-h-[520px] md:min-h-[500px]">
        {/* Text */}
        <div key={`txt-${s.id}`} className="hero-in-text order-2 md:order-1 text-center md:text-left" aria-live="polite">
          {s.tagline && (
            <p
              className={cn("text-xs sm:text-sm font-semibold tracking-wide uppercase", !s.taglineColor && (dark ? "text-sky-200" : "text-[var(--brand-700)]"))}
              style={s.taglineColor ? { color: s.taglineColor } : undefined}
            >
              {s.tagline}
            </p>
          )}
          <h2
            className={cn("mt-2 text-4xl sm:text-5xl lg:text-6xl font-black tracking-tight leading-[1.02]", !s.titleColor && (dark ? "text-white" : "text-neutral-900"))}
            style={s.titleColor ? { color: s.titleColor } : undefined}
          >
            {s.title}
          </h2>

          {(s.chip1 || s.chip2) && (
            <div className="mt-4 flex flex-wrap justify-center md:justify-start gap-2">
              {[s.chip1, s.chip2].filter(Boolean).map((c) => (
                <span
                  key={c}
                  className={cn(
                    "rounded-full px-3 py-1 text-xs font-semibold backdrop-blur border",
                    dark ? "bg-white/10 border-white/20 text-white" : "bg-white/70 border-black/10 text-neutral-800",
                  )}
                >
                  {c}
                </span>
              ))}
            </div>
          )}

          <div className="mt-6 flex flex-wrap items-center justify-center md:justify-start gap-4">
            <Link
              href={href}
              className={cn(
                "inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-bold transition active:scale-[0.97]",
                s.buttonColor
                  ? cn("hover:brightness-110", isDarkBg(s.buttonColor) ? "text-white" : "text-neutral-900")
                  : dark ? "bg-white text-neutral-900 hover:bg-sky-100" : "bg-[#0c4a6e] text-white hover:bg-[var(--brand-600)]",
              )}
              style={s.buttonColor ? { backgroundColor: s.buttonColor } : undefined}
            >
              {s.ctaLabel || "Shop now"} <ArrowUpRight className="w-4 h-4" />
            </Link>
            {s.priceText && (
              <span className={cn("text-lg font-extrabold", dark ? "text-white" : "text-neutral-900")}>{s.priceText}</span>
            )}
          </div>
        </div>

        {/* Image */}
        <Link
          key={`img-${s.id}`}
          href={href}
          tabIndex={-1}
          aria-hidden="true"
          className="hero-in-img order-1 md:order-2 relative block w-full aspect-[4/3] rounded-[1.75rem] overflow-hidden shadow-[0_30px_60px_-25px_rgba(0,0,0,0.45)] bg-white"
        >
          {img && (
            <Image
              src={img}
              alt=""
              fill
              sizes="(min-width: 768px) 50vw, 100vw"
              className="object-cover"
              priority={index === 0}
              unoptimized={img.startsWith("http")}
            />
          )}
        </Link>
      </div>

      {/* Controls: thumbnails with progress + arrows */}
      {count > 1 && (
        <div className="relative flex items-center gap-3 px-5 sm:px-10 lg:px-14 pb-6">
          <div className="flex-1 flex gap-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {slides.map((sl, i) => (
              <button
                key={sl.id}
                type="button"
                onClick={() => go(i)}
                aria-label={`Show ${sl.title}`}
                aria-current={i === index}
                className={cn(
                  "relative shrink-0 min-w-[7.5rem] rounded-xl px-3 pt-2 pb-3 text-left text-xs font-semibold overflow-hidden transition-colors",
                  dark
                    ? i === index ? "bg-white/15 text-white" : "text-white/60 hover:text-white"
                    : i === index ? "bg-white/80 text-neutral-900" : "text-neutral-500 hover:text-neutral-900",
                )}
              >
                {sl.title}
                <span className={cn("absolute left-3 right-3 bottom-1.5 h-0.5 rounded-full", dark ? "bg-white/20" : "bg-black/10")}>
                  {i === index && (
                    <span
                      key={`${sl.id}-${index}`}
                      className={cn("hero-progress block h-full rounded-full", dark ? "bg-white" : "bg-[#0c4a6e]")}
                      style={{ animationDuration: `${INTERVAL_MS}ms`, animationPlayState: paused ? "paused" : "running" }}
                    />
                  )}
                </span>
              </button>
            ))}
          </div>
          {[
            { dir: -1, Icon: ArrowLeft, label: "Previous slide" },
            { dir: 1, Icon: ArrowRight, label: "Next slide" },
          ].map(({ dir, Icon, label }) => (
            <button
              key={dir}
              type="button"
              onClick={() => go(index + dir)}
              aria-label={label}
              className={cn(
                "hidden sm:flex w-11 h-11 shrink-0 items-center justify-center rounded-full border transition-colors",
                dark ? "border-white/25 text-white hover:bg-white/15" : "border-black/15 text-neutral-900 bg-white/60 hover:bg-white",
              )}
            >
              <Icon className="w-4 h-4" />
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
