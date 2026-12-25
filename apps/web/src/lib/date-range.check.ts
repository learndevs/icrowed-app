// Self-check: npx tsx apps/web/src/lib/date-range.check.ts
import assert from "node:assert/strict";
import { daysInRange, rangeLabel, rangeToDates } from "./date-range";

const now = new Date("2026-12-24T20:00:00Z"); // 01:30 on 25 December in Sri Lanka
const iso = (r: { from: Date; to: Date }) => [r.from.toISOString(), r.to.toISOString()];

assert.deepEqual(iso(rangeToDates("today", null, null, now)), ["2026-12-24T18:30:00.000Z", "2026-12-25T18:29:59.999Z"]);
assert.equal(daysInRange(rangeToDates("7d", null, null, now)).length, 7);
assert.deepEqual(daysInRange(rangeToDates("7d", null, null, now)).at(-1), "2026-12-25");
// Custom dates include the whole last day, in either order.
const custom = rangeToDates("custom", "2026-12-01", "2026-12-03", now);
assert.deepEqual(daysInRange(custom), ["2026-12-01", "2026-12-02", "2026-12-03"]);
assert.deepEqual(iso(rangeToDates("custom", "2026-12-03", "2026-12-01", now)), iso(custom));
assert.equal(rangeLabel(custom), "1 Dec 2026 to 3 Dec 2026");
// Bad input falls back to 30 days.
for (const bad of ["", "abc", "2026-13-01", "2026-02-31", "0001-01-01", null]) {
  assert.equal(daysInRange(rangeToDates("custom", bad, "2026-12-01", now)).length, 30, String(bad));
}
assert.equal(daysInRange(rangeToDates("nonsense", null, null, now)).length, 30);
console.log("date-range ok");
