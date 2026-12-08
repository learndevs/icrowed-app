import type { HeroSlideInput } from "@icrowd/database/queries";

const HEX = /^#[0-9a-f]{6}$/i;

/** A #rrggbb colour, or null for "automatic". */
function hex(v: unknown): string | null {
  return typeof v === "string" && HEX.test(v) ? v : null;
}

function str(v: unknown, max: number): string | null {
  return typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null;
}

/** Only site paths or http(s) URLs — blocks javascript: and similar in hrefs/src. */
function safeUrl(v: unknown): string | null {
  const s = str(v, 2000);
  if (!s) return null;
  return s.startsWith("/") && !s.startsWith("//") ? s : /^https?:\/\//i.test(s) ? s : null;
}

/** Validates admin input for a hero slide. Returns an error string or clean data. */
export function parseHeroSlideBody(body: unknown): { error: string } | { data: HeroSlideInput } {
  const b = (body ?? {}) as Record<string, unknown>;
  const title = str(b.title, 120);
  if (!title) return { error: "title is required" };
  const bg = typeof b.bgColor === "string" && HEX.test(b.bgColor) ? b.bgColor : "#f5f5f7";
  return {
    data: {
      title,
      tagline: str(b.tagline, 200),
      priceText: str(b.priceText, 60),
      chip1: str(b.chip1, 40),
      chip2: str(b.chip2, 40),
      ctaLabel: str(b.ctaLabel, 40),
      linkUrl: safeUrl(b.linkUrl),
      imageUrl: safeUrl(b.imageUrl),
      bgColor: bg,
      taglineColor: hex(b.taglineColor),
      titleColor: hex(b.titleColor),
      buttonColor: hex(b.buttonColor),
      isActive: b.isActive !== false,
      sortOrder: Number.isFinite(Number(b.sortOrder)) ? Math.trunc(Number(b.sortOrder)) : 0,
    },
  };
}

/** True when text on this background should be white. */
export function isDarkBg(hex: string): boolean {
  if (!HEX.test(hex)) return false;
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  return 0.299 * r + 0.587 * g + 0.114 * b < 140;
}
