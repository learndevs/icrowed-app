// Self-check: npx tsx apps/web/src/lib/coupons.check.ts
import assert from "node:assert/strict";
import { couponDiscount, couponProblem, normalizeCouponCode } from "./coupons";

const base = { type: "fixed", value: "500", isActive: true, expiresAt: null, maxUses: 1, usedCount: 0, minOrderAmount: null };

assert.equal(couponDiscount({ type: "percent", value: "10" }, 12345), 1235);
assert.equal(couponDiscount({ type: "percent", value: "250" }, 1000), 1000); // capped at 100%
assert.equal(couponDiscount({ type: "fixed", value: "500" }, 300), 300); // never more than the subtotal
assert.equal(couponDiscount({ type: "fixed", value: "-50" }, 300), 0);

assert.equal(couponProblem(base, 1000), null);
assert.match(couponProblem({ ...base, usedCount: 1 }, 1000)!, /usage limit/);
assert.match(couponProblem({ ...base, isActive: false }, 1000)!, /no longer active/);
assert.match(couponProblem({ ...base, expiresAt: "2000-01-01" }, 1000)!, /expired/);
assert.match(couponProblem({ ...base, minOrderAmount: "5000" }, 1000)!, /Minimum order/);
assert.equal(normalizeCouponCode("  spin-ab12 "), "SPIN-AB12");

console.log("coupons ok");
