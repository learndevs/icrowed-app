// Self-check: npx tsx apps/web/src/lib/spin-game.check.ts
import assert from "node:assert/strict";
import { SPIN_SEGMENTS, pickSegment, spinPeriod, whatsappDigits } from "./spin-game";

assert.equal(SPIN_SEGMENTS.reduce((s, x) => s + x.weight, 0), 100);
assert.equal(pickSegment(0), 0);
assert.equal(pickSegment(0.1699), 0);
assert.equal(pickSegment(0.17), 1);
assert.equal(pickSegment(0.999999), SPIN_SEGMENTS.length - 1);

const odds: Record<string, number> = {};
for (const s of SPIN_SEGMENTS) odds[s.label] = (odds[s.label] ?? 0) + s.weight;
assert.deepEqual(odds, { "200": 50, FREE: 40, "500": 10 });

// 31 Dec 20:00 UTC is already 1 Jan in Colombo (UTC+5:30).
assert.equal(spinPeriod(new Date("2026-12-31T20:00:00Z")), "2027-01");
assert.equal(spinPeriod(new Date("2026-12-31T18:00:00Z")), "2026-12");

assert.equal(whatsappDigits("077 123 4567"), "94771234567");
assert.equal(whatsappDigits("+94 77-123-4567"), "94771234567");
assert.equal(whatsappDigits(null), "");

console.log("spin-game ok");
