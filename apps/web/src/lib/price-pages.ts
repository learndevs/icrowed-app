// "Price in Sri Lanka" pages: URL rules, live placeholders and admin input validation.

/** The original hand-built page keeps its ranked URL; every other page lives under /prices. */
export const LEGACY_PRICE_SLUG = "iphone-price-sri-lanka";

export function pricePagePath(slug: string): string {
  return slug === LEGACY_PRICE_SLUG ? `/${LEGACY_PRICE_SLUG}` : `/prices/${slug}`;
}

export type PricePageVars = { min: string; max: string; count: string; month: string };

/** "{min}", "{max}", "{count}", "{month}" → live values; unknown {words} are left as typed. */
export function fillPlaceholders(text: string, vars: PricePageVars): string {
  return text.replace(/\{(min|max|count|month)\}/g, (_, k: keyof PricePageVars) => vars[k]);
}

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function str(v: unknown, max: number, label: string, required = false): string | null {
  const s = typeof v === "string" ? v.trim() : "";
  if (!s) {
    if (required) throw new Error(`${label} is required`);
    return null;
  }
  if (s.length > max) throw new Error(`${label} must be ${max} characters or fewer`);
  return s;
}

function list<T>(v: unknown, max: number, label: string, item: (x: Record<string, unknown>, i: number) => T | null): T[] {
  if (v == null) return [];
  if (!Array.isArray(v)) throw new Error(`${label} must be a list`);
  const out = v.map((x, i) => item((x ?? {}) as Record<string, unknown>, i)).filter((x): x is T => x !== null);
  if (out.length > max) throw new Error(`At most ${max} ${label.toLowerCase()}`);
  return out;
}

/** Internal path ("/x", not "//x") or full http(s) URL. */
function safeHref(v: unknown): string | null {
  const s = typeof v === "string" ? v.trim() : "";
  if (/^\/(?!\/)/.test(s) || /^https?:\/\/\S+$/i.test(s)) return s.slice(0, 500);
  return null;
}

/** Only our own uploads: next/image would reject unknown remote hosts anyway. */
function homeImage(v: unknown): string | null {
  const s = typeof v === "string" ? v.trim() : "";
  if (!s) return null;
  if (!/^\/uploads\/[\w./-]+$/.test(s) || s.includes("..")) throw new Error("Image must be an uploaded file");
  return s;
}

/** Validates the admin form body. Throws with a readable message. Empty rows are dropped. */
export function parsePricePageBody(body: unknown) {
  const b = (body ?? {}) as Record<string, unknown>;
  const slug = str(b.slug, 120, "URL slug", true)!.toLowerCase();
  if (!SLUG_RE.test(slug)) throw new Error("URL slug may only contain lowercase letters, numbers and single dashes");
  const optSlug = (v: unknown, label: string) => {
    const s = str(v, 100, label)?.toLowerCase() ?? null;
    if (s && !SLUG_RE.test(s)) throw new Error(`${label} is not a valid slug`);
    return s;
  };
  return {
    slug,
    title: str(b.title, 160, "Title", true)!,
    metaDescription: str(b.metaDescription, 300, "Meta description"),
    intro: str(b.intro, 2000, "Intro"),
    categorySlug: optSlug(b.categorySlug, "Category"),
    brandSlug: optSlug(b.brandSlug, "Brand"),
    nameContains: str(b.nameContains, 60, "Name contains"),
    faqs: list(b.faqs, 20, "FAQs", (x, i) => {
      const question = str(x.question, 200, `FAQ ${i + 1} question`);
      const answer = str(x.answer, 1500, `FAQ ${i + 1} answer`);
      if (!question && !answer) return null;
      if (!question || !answer) throw new Error(`FAQ ${i + 1} needs both a question and an answer`);
      return { question, answer };
    }),
    sections: list(b.sections, 10, "Sections", (x, i) => {
      const heading = str(x.heading, 160, `Section ${i + 1} heading`);
      const text = str(x.body, 4000, `Section ${i + 1} text`);
      if (!heading && !text) return null;
      if (!heading || !text) throw new Error(`Section ${i + 1} needs both a heading and text`);
      return { heading, body: text };
    }),
    relatedLinks: list(b.relatedLinks, 12, "Links", (x, i) => {
      const label = str(x.label, 60, `Link ${i + 1} label`);
      if (!label && !x.href) return null;
      const href = safeHref(x.href);
      if (!label || !href) throw new Error(`Link ${i + 1} needs a label and a URL starting with / or https://`);
      return { label, href };
    }),
    isPublished: b.isPublished === undefined ? true : Boolean(b.isPublished),
    sortOrder: Number.isInteger(Number(b.sortOrder)) ? Number(b.sortOrder) : 0,
    imageUrl: homeImage(b.imageUrl),
    showOnHome: Boolean(b.showOnHome),
  };
}

/** Postgres unique violation (drizzle may wrap it in `cause`). */
export function isDuplicateSlug(err: unknown) {
  const e = err as { code?: string; cause?: { code?: string } };
  return e?.code === "23505" || e?.cause?.code === "23505";
}
