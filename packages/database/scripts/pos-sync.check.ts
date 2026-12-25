// Database self-check for stock returns and the POS connection. Needs a throwaway database whose name ends in _test:
//   createdb icrowd_test && DATABASE_URL=postgresql://localhost/icrowd_test bash scripts/db-migrate.sh
//   DATABASE_URL=postgresql://localhost/icrowd_test npx tsx packages/database/scripts/pos-sync.check.ts
import assert from "node:assert/strict";
import { eq } from "drizzle-orm";

if (!/_test(\?|$)/.test(process.env.DATABASE_URL ?? "")) throw new Error("Refusing to run: DATABASE_URL must end in _test");

async function main() {
  const { db, orders, orderItems, products, productVariants, prepareAndReserveOrderItems } = await import("../src/index");
  const q = await import("../src/queries/index");
  const run = Date.now();

  const product = async (sku: string | null, stock: number, price = "100.00") =>
    (await db.insert(products).values({ name: `T ${sku}`, slug: `t-${run}-${Math.random()}`, sku, stock, price }).returning())[0]!;
  const get = async (id: string) => (await db.select().from(products).where(eq(products.id, id)))[0]!;
  const variant = async (id: string) => (await db.select().from(productVariants).where(eq(productVariants.id, id)))[0]!;

  let n = 0;
  async function order(items: { productId?: string; variantId?: string; quantity: number; unitPrice: number }[], fail = false) {
    const orderNumber = `T-${run}-${++n}`;
    const id = await db.transaction(async (tx) => {
      await q.lockInventory(tx);
      const prepared = await prepareAndReserveOrderItems(items, tx);
      const [o] = await tx.insert(orders).values({
        orderNumber, customerName: "T", customerEmail: "t@example.com", customerPhone: "0", shippingAddressLine1: "x",
        shippingCity: "x", shippingDistrict: "x", subtotal: "1", total: "1", paymentMethod: "cash_on_delivery",
      }).returning();
      await tx.insert(orderItems).values(prepared.map((p) => ({ ...p, orderId: o!.id })));
      await q.recordOrderSale(tx, o!.id, orderNumber);
      if (fail) throw new Error("rollback");
      return o!.id;
    });
    return { id, orderNumber };
  }
  const giveBack = (id: string, status: string) =>
    db.transaction(async (tx) => { await q.lockInventory(tx); return q.returnOrderStock(tx, id, status); });
  const push = (appliedSeq: number, items: Partial<import("../src/queries/posSync").PosStockItem>[], more = {}) =>
    q.applyPosStockPush({ syncId: "s", full: false, last: true, appliedSeq,
      items: items.map((i) => ({ code: "X", name: "x", unit: "EA", active: true, quantity: 0, priceMinor: null, oldPriceMinor: null, barcodes: [], ...i })), ...more });

  await q.setPosMode("website");
  const A = `A${run}`, B = `B${run}`, C = `C${run}`;

  // Website mode: stock comes back once, no events.
  const a = await product(A.toLowerCase(), 5); // lower case on purpose
  const seq0 = await q.latestPosSeq();
  const o1 = await order([{ productId: a.id, quantity: 2, unitPrice: 100 }]);
  assert.equal((await get(a.id)).stock, 3);
  assert.equal(await giveBack(o1.id, "pending"), true);
  assert.equal(await giveBack(o1.id, "pending"), false);
  assert.equal((await get(a.id)).stock, 5);
  assert.equal(await q.latestPosSeq(), seq0);
  await assert.rejects(push(0, [{ code: A }]), /manages its own stock/);

  // POS mode
  await q.setPosToken("0".repeat(64));
  await q.setPosMode("pos");
  const base = await q.latestPosSeq();
  assert.deepEqual(await push(base, [{ code: A, quantity: 10, priceMinor: 14990, oldPriceMinor: 19990, barcodes: [{ code: "479", packQty: 6 }] }]), []);
  assert.deepEqual((({ stock, price, comparePrice }) => ({ stock, price, comparePrice }))(await get(a.id)), { stock: 10, price: "149.90", comparePrice: "199.90" });

  // A sale the POS has not collected survives a push made from older figures.
  const o2 = await order([{ productId: a.id, quantity: 3, unitPrice: 149.9 }]);
  await push(base, [{ code: A, quantity: 10 }]);
  assert.equal((await get(a.id)).stock, 7);
  const seqSale = await q.latestPosSeq();
  await push(seqSale, [{ code: A, quantity: 7 }]);
  await push(seqSale, [{ code: A, quantity: 7 }]); // repeated call
  assert.equal((await get(a.id)).stock, 7);
  assert.equal((await get(a.id)).price, "149.90"); // no price sent = kept
  await push(base, [{ code: A, quantity: 99 }]); // late, older call
  assert.equal((await get(a.id)).stock, 7);
  await assert.rejects(push(seqSale + 1, [{ code: A }]), /ahead/);

  // Cancel tells the POS once, with the sold quantities.
  await giveBack(o2.id, "confirmed");
  await giveBack(o2.id, "confirmed");
  const ev = (await q.listPosEvents(base, 100)).events;
  assert.deepEqual(ev.map((e) => [e.type, e.reference, e.lines]), [
    ["SALE", o2.orderNumber, [{ code: A, quantity: 3 }]],
    ["CANCEL", o2.orderNumber, [{ code: A, quantity: 3 }]],
  ]);
  await push(seqSale, [{ code: A, quantity: 7 }]);
  assert.equal((await get(a.id)).stock, 10);
  const o3 = await order([{ productId: a.id, quantity: 1, unitPrice: 149.9 }]);
  await giveBack(o3.id, "delivered");
  assert.equal((await q.listPosEvents(0, 500)).events.at(-1)!.type, "RETURN");

  // An order placed before the POS took over sends nothing on cancel.
  const last = await q.latestPosSeq();
  await db.update(orders).set({ stockReturnedAt: null }).where(eq(orders.id, o1.id));
  await giveBack(o1.id, "pending");
  assert.equal(await q.latestPosSeq(), last);

  // A rolled back order leaves nothing behind.
  await assert.rejects(order([{ productId: a.id, quantity: 1, unitPrice: 149.9 }], true), /rollback/);
  assert.equal(await q.latestPosSeq(), last);

  // Negative, inactive, not tracked, fractions, unknown code
  await push(last, [{ code: A, quantity: -4 }]);
  assert.equal((await get(a.id)).stock, 0);
  await push(last, [{ code: A, quantity: 4.9 }]);
  assert.equal((await get(a.id)).stock, 4);
  await push(last, [{ code: A, quantity: null }]);
  assert.equal((await get(a.id)).stock, 4);
  await push(last, [{ code: A, quantity: 9, active: false }]);
  assert.equal((await get(a.id)).stock, 0);
  assert.deepEqual(await push(last, [{ code: C, quantity: 1 }, { code: A, quantity: 6 }]), [C]);
  assert.equal((await get(a.id)).stock, 6);

  // Options: own stock and price; the parent shows the total, and its price moves only when every option has one.
  const p = await product(null, 0, "500.00");
  const [v1, v2] = await db.insert(productVariants).values([
    { productId: p.id, name: "one", sku: B, stock: 0 }, { productId: p.id, name: "two", sku: `${B}-2`, stock: 4 },
  ]).returning();
  await push(last, [{ code: B, quantity: 3, priceMinor: 40000 }]);
  assert.deepEqual([(await variant(v1!.id)).stock, (await variant(v1!.id)).price, (await get(p.id)).stock], [3, "400.00", 7]);
  assert.equal((await get(p.id)).price, "500.00"); // "two" sells at the parent price
  await push(last, [{ code: `${B}-2`, quantity: 4, priceMinor: 45000 }]);
  assert.equal((await get(p.id)).price, "400.00");

  // An admin edit of a POS product is put right again.
  await db.update(products).set({ stock: 999, price: "1.00" }).where(eq(products.id, a.id));
  await push(last, [{ code: A, quantity: 6, priceMinor: 14990 }]);
  await db.update(products).set({ stock: 999, price: "1.00" }).where(eq(products.id, a.id));
  await q.reapplyPosStock(a.id);
  assert.deepEqual([(await get(a.id)).stock, (await get(a.id)).price], [6, "149.90"]);

  // 40 orders at once for 25 pieces, a reader polling and the POS pushing meanwhile: nothing missed, nothing oversold.
  await push(last, [{ code: A, quantity: 25 }]);
  let cursor = last;
  const seen: number[] = [];
  let onHand = 25;
  let running = true;
  const pos = (async () => {
    while (running || cursor < (await q.latestPosSeq())) {
      const { events } = await q.listPosEvents(cursor, 3);
      for (const e of events) { seen.push(e.seq); cursor = e.seq; for (const l of e.lines) onHand -= l.quantity; }
      await push(cursor, [{ code: A, quantity: onHand }]);
    }
  })();
  const results = await Promise.allSettled(Array.from({ length: 40 }, () => order([{ productId: a.id, quantity: 1, unitPrice: 149.9 }])));
  running = false;
  await pos;
  assert.equal(results.filter((r) => r.status === "fulfilled").length, 25);
  assert.equal(seen.length, 25);
  assert.equal(onHand, 0);
  assert.equal((await get(a.id)).stock, 0);

  // A full push forgets codes it did not name, and never touches the website's products.
  const s = await q.latestPosSeq();
  await push(s, [{ code: A, quantity: 2 }], { syncId: "full-1", full: true });
  const lists = await q.listPosMismatches(500);
  assert.ok(lists.notInPos.some((r) => r.sku === B));
  assert.equal((await variant(v1!.id)).stock, 3);

  // Store count: shared draft, repeated scans, packs, corrections, one COUNT event.
  await push(s, [{ code: A, quantity: 2, barcodes: [{ code: "0012345678905", packQty: 6 }] }, { code: C, quantity: null }], {
    locations: [{ code: "L1", name: "Store 1" }],
  });
  await assert.rejects(q.openStoreCount("NOPE", "a"), /Choose a store/);
  const [c1, c2] = await Promise.all([q.openStoreCount("L1", "a"), q.openStoreCount("L1", "b")]);
  assert.equal(c1, c2);
  const scan = (code: string, quantity: number, more = {}) => q.recordCountScan(c1, { id: crypto.randomUUID(), code, quantity, ...more });
  const same = { id: crypto.randomUUID(), code: A.toLowerCase(), quantity: 1 };
  await Promise.all([q.recordCountScan(c1, same), q.recordCountScan(c1, same), q.recordCountScan(c1, same)]);
  assert.equal((await scan("012345678905", 2)).quantity, 13); // UPC-A form of the EAN-13 barcode, 2 packs of 6
  assert.equal((await scan(A, 4, { set: true })).quantity, 4);
  await Promise.all(Array.from({ length: 20 }, () => scan(A, 1)));
  assert.equal((await scan(A, 1)).quantity, 25);
  await assert.rejects(scan("UNKNOWN", 1), /No product/);
  await assert.rejects(scan(C, 1), /does not track stock/);
  await assert.rejects(scan(A, 1.5), /Whole numbers/);
  const send = () => q.submitStoreCount(c1, { full: true, by: "Staff", byEmail: "a" });
  const sent = await Promise.allSettled([send(), send()]);
  assert.equal(sent.filter((r) => r.status === "fulfilled").length, 1);
  const { events } = await q.listPosEvents(s, 10);
  assert.equal(events.length, 1);
  assert.deepEqual([events[0]!.type, events[0]!.location, events[0]!.fullCount, events[0]!.lines], ["COUNT", "L1", true, [{ code: A, quantity: 25 }]]);
  await assert.rejects(scan(A, 1), /already submitted/);
  assert.equal((await get(a.id)).stock, 2); // the count changes nothing here until the POS sends stock
  assert.equal((await q.listStoreCounts())[0]!.collected, false);
  await push(events[0]!.seq, []);
  assert.equal((await q.listStoreCounts())[0]!.collected, true);
  const empty = await q.openStoreCount("L1", "a");
  await assert.rejects(q.submitStoreCount(empty, { full: true, by: "x", byEmail: "x" }), /Scan at least one/);
  await q.discardStoreCount(empty);

  await q.setPosMode("website");
  console.log("pos-sync database checks ok");
  process.exit(0);
}
main().catch((e) => { console.error(e); process.exit(1); });
