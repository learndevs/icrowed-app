// Self-check: npx tsx apps/web/src/lib/price-pages.check.ts
import assert from "node:assert/strict";
import { fillPlaceholders, parsePricePageBody, pricePagePath } from "./price-pages";

assert.equal(pricePagePath("iphone-price-sri-lanka"), "/iphone-price-sri-lanka");
assert.equal(pricePagePath("dji-drone-price-sri-lanka"), "/prices/dji-drone-price-sri-lanka");

const vars = { min: "LKR 1,000", max: "LKR 9,000", count: "4", month: "December 2026" };
assert.equal(fillPlaceholders("From {min} to {max}, {count} models, {month}. {other}", vars),
  "From LKR 1,000 to LKR 9,000, 4 models, December 2026. {other}");

const ok = parsePricePageBody({
  slug: "DJI-Drone-Price", title: " DJI Drone Price in Sri Lanka ", brandSlug: "dji",
  faqs: [{ question: "Q?", answer: "A." }, { question: "", answer: "" }],
  relatedLinks: [{ label: "Drones", href: "/categories/drones" }],
});
assert.equal(ok.slug, "dji-drone-price");
assert.equal(ok.title, "DJI Drone Price in Sri Lanka");
assert.equal(ok.faqs.length, 1, "empty FAQ rows are dropped");
assert.equal(ok.isPublished, true);

assert.throws(() => parsePricePageBody({ slug: "bad slug!", title: "x" }), /URL slug/);
assert.throws(() => parsePricePageBody({ slug: "ok", title: "" }), /Title is required/);
assert.throws(() => parsePricePageBody({ slug: "ok", title: "x", faqs: [{ question: "Q?" }] }), /both a question/);
assert.throws(() => parsePricePageBody({ slug: "ok", title: "x", relatedLinks: [{ label: "x", href: "javascript:alert(1)" }] }), /URL starting/);
assert.throws(() => parsePricePageBody({ slug: "ok", title: "x", relatedLinks: [{ label: "x", href: "//evil.com" }] }), /URL starting/);

console.log("price-pages ok");

// Home card image: only our own uploads.
{
  const base = { slug: "a-b", title: "T" };
  assert.equal(parsePricePageBody({ ...base, imageUrl: "/uploads/offers/x/y.webp" }).imageUrl, "/uploads/offers/x/y.webp");
  assert.equal(parsePricePageBody({ ...base, imageUrl: "" }).imageUrl, null);
  for (const bad of ["https://evil.com/a.png", "/uploads/../../etc/passwd", "javascript:alert(1)"]) {
    assert.throws(() => parsePricePageBody({ ...base, imageUrl: bad }));
  }
  assert.equal(parsePricePageBody({ ...base, showOnHome: true }).showOnHome, true);
}
console.log("price-pages home ok");
