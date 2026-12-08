// Self-check for hero slide input validation. Run: npx tsx src/lib/hero-slides.check.ts
import assert from "node:assert/strict";
import { parseHeroSlideBody, isDarkBg } from "./hero-slides";

assert.deepEqual(parseHeroSlideBody({}), { error: "title is required" });

const ok = parseHeroSlideBody({
  title: " iPhone ", linkUrl: "javascript:alert(1)", imageUrl: "//evil.com/x.png",
  bgColor: "red;}</style>", sortOrder: "2.7", isActive: false,
});
assert.ok("data" in ok);
assert.equal(ok.data.title, "iPhone");
assert.equal(ok.data.linkUrl, null);
assert.equal(ok.data.imageUrl, null);
assert.equal(ok.data.bgColor, "#f5f5f7");
assert.equal(ok.data.sortOrder, 2);
assert.equal(ok.data.isActive, false);

const good = parseHeroSlideBody({ title: "x", linkUrl: "/categories/phones", imageUrl: "https://cdn.x/a.png", bgColor: "#0b1e33" });
assert.ok("data" in good && good.data.linkUrl === "/categories/phones" && good.data.imageUrl === "https://cdn.x/a.png");

const colours = parseHeroSlideBody({ title: "x", taglineColor: "#ff0000", titleColor: "", buttonColor: "red;x" });
assert.ok("data" in colours);
assert.equal(colours.data.taglineColor, "#ff0000");
assert.equal(colours.data.titleColor, null);
assert.equal(colours.data.buttonColor, null);

assert.equal(isDarkBg("#0b1e33"), true);
assert.equal(isDarkBg("#f5f5f7"), false);
console.log("hero-slides checks passed");
