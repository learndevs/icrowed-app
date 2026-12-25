// Self-check: npx tsx apps/web/src/lib/pos-sync.check.ts
import assert from "node:assert/strict";
import { eventRange, hashToken, parseStockPush, tokenMatches } from "./pos-sync";

const h = hashToken("secret-token");
assert.ok(tokenMatches("Bearer secret-token", h));
for (const bad of [null, "", "Bearer ", "Bearer wrong", "secret-token", "Basic secret-token"]) assert.ok(!tokenMatches(bad, h));
assert.ok(!tokenMatches("Bearer secret-token", null)); // no token saved yet

assert.deepEqual(eventRange("5", "9999"), { after: 5, limit: 500 });
assert.deepEqual(eventRange(null, null), { after: 0, limit: 200 });
assert.throws(() => eventRange("-1", null));
assert.throws(() => eventRange("x", null));

const item = { code: "case-blk", name: "Case", quantity: 3, priceMinor: 149900, oldPriceMinor: 179900 };
const push = (i: object, more: object = {}) => parseStockPush({ syncId: "a", appliedSeq: 0, items: [{ ...item, ...i }], ...more });
assert.equal(push({}).items[0]!.code, "CASE-BLK");
assert.equal(push({}).items[0]!.oldPriceMinor, 179900);
assert.equal(push({ oldPriceMinor: 100 }).items[0]!.oldPriceMinor, null); // not a real discount
assert.equal(push({ quantity: null }).items[0]!.quantity, null);
assert.equal(push({ quantity: -2 }).items[0]!.quantity, -2);
assert.equal(push({ priceMinor: null }).items[0]!.priceMinor, null);
for (const bad of [{ quantity: undefined }, { quantity: "3" }, { priceMinor: 0 }, { priceMinor: 10.5 }, { priceMinor: 1e12 },
  { code: "a b" }, { code: "" }, { active: "no" }, { barcodes: [{ code: "1", packQty: 0 }] }]) assert.throws(() => push(bad), JSON.stringify(bad));
assert.throws(() => parseStockPush({ syncId: "a", appliedSeq: 0, items: [item, { ...item, code: "CASE-BLK" }] }));
assert.throws(() => push({}, { appliedSeq: -1 }));
assert.throws(() => parseStockPush(null));
console.log("pos-sync ok");
