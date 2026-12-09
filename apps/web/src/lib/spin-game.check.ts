// Self-check: npx tsx apps/web/src/lib/spin-game.check.ts
import assert from "node:assert/strict";
import {
  DEFAULT_SPIN_ODDS,
  SPIN_PRIZES,
  SPIN_SEGMENTS,
  parseSpinOdds,
  pickSpinSegment,
  spinOddsOrDefault,
  spinPeriod,
  whatsappDigits,
} from "./spin-game";

const D = DEFAULT_SPIN_ODDS;
const keyAt = (r1: number, r2 = 0, odds = D) => SPIN_SEGMENTS[pickSpinSegment(r1, r2, odds)].key;
assert.equal(keyAt(0), "none");
assert.equal(keyAt(0.5999), "none");
assert.equal(keyAt(0.6), "p200");
assert.equal(keyAt(0.7999), "p200");
assert.equal(keyAt(0.8), "free");
assert.equal(keyAt(0.9), "p500");
assert.equal(keyAt(0.999999, 0.999999), "p500");
// Every prize has a slice to land on, whatever r2 is.
for (const p of SPIN_PRIZES) for (const r2 of [0, 0.5, 0.999999]) {
  const odds = { none: 0, p200: 0, free: 0, p500: 0, [p.key]: 100 };
  assert.equal(keyAt(0.3, r2, odds), p.key);
}
// A 0% prize is never picked.
for (let i = 0; i < 1000; i++) assert.notEqual(keyAt(i / 1000, 0.5, { none: 50, p200: 50, free: 0, p500: 0 }), "free");

assert.deepEqual(parseSpinOdds({ none: "60", p200: 20, free: 10, p500: 10 }), D);
assert.throws(() => parseSpinOdds({ none: 60, p200: 20, free: 10, p500: 9 }), /add up to 100/);
assert.throws(() => parseSpinOdds({ none: 61.5, p200: 18.5, free: 10, p500: 10 }), /whole number/);
assert.throws(() => parseSpinOdds({ none: -10, p200: 90, free: 10, p500: 10 }), /whole number/);
assert.deepEqual(spinOddsOrDefault(null), D);

// 31 Dec 20:00 UTC is already 1 Jan in Colombo (UTC+5:30).
assert.equal(spinPeriod(new Date("2026-12-31T20:00:00Z")), "2027-01");
assert.equal(spinPeriod(new Date("2026-12-31T18:00:00Z")), "2026-12");

assert.equal(whatsappDigits("077 123 4567"), "94771234567");
assert.equal(whatsappDigits("+94 77-123-4567"), "94771234567");
assert.equal(whatsappDigits(null), "");

console.log("spin-game ok");
