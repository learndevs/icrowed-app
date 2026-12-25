import { and, asc, eq, gt, inArray, isNull, sql } from "drizzle-orm";
import { db } from "../db";
import {
  orderItems,
  orders,
  posBarcodes,
  posEvents,
  posStock,
  posSyncState,
  products,
  productVariants,
  type PosEventLine,
  type PosEventType,
  type PosLocation,
} from "../schema";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

export type PosStockItem = {
  code: string;
  name: string;
  unit: string;
  active: boolean;
  quantity: number | null;
  priceMinor: number | null;
  oldPriceMinor: number | null;
  barcodes: { code: string; packQty: number }[];
};
export type PosStockPush = {
  syncId: string;
  full: boolean;
  last: boolean;
  appliedSeq: number;
  items: PosStockItem[];
  locations?: PosLocation[];
};

export class PosSyncError extends Error {
  constructor(
    message: string,
    readonly status = 400,
  ) {
    super(message);
    this.name = "PosSyncError";
  }
}

export const posCode = (sku: string) => sku.trim().toUpperCase();

/**
 * One writer at a time for anything that changes stock or adds an event. Call it FIRST in the transaction, before
 * touching a stock row. It keeps events in commit order (the POS would skip one that appears late) and avoids deadlocks.
 * Use only `tx` until commit: a second pool connection inside the lock can exhaust the pool.
 */
export async function lockInventory(tx: Tx) {
  await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext('pos-sync'))`);
}

export async function getPosSyncState(executor: Tx | typeof db = db) {
  const [row] = await executor.select().from(posSyncState).where(eq(posSyncState.id, 1));
  if (!row) throw new Error("pos_sync_state is empty: run scripts/db-migrate.sh");
  return row;
}

/** Records an event when the POS manages stock. Caller holds lockInventory. */
async function addEvent(tx: Tx, type: PosEventType, reference: string, lines: PosEventLine[]) {
  if (lines.length === 0) return;
  if ((await getPosSyncState(tx)).mode !== "pos") return;
  await tx.insert(posEvents).values({ type, reference, lines });
}

/** Call after the order's items are inserted. Items without their own SKU are not in the POS and are left out. */
export async function recordOrderSale(tx: Tx, orderId: string, orderNumber: string) {
  const rows = await tx
    .select({
      variantId: orderItems.variantId,
      variantSku: productVariants.sku,
      productSku: products.sku,
      quantity: orderItems.quantity,
    })
    .from(orderItems)
    .leftJoin(productVariants, eq(orderItems.variantId, productVariants.id))
    .leftJoin(products, eq(orderItems.productId, products.id))
    .where(eq(orderItems.orderId, orderId));

  const byCode = new Map<string, number>();
  for (const r of rows) {
    const sku = r.variantId ? r.variantSku : r.productSku;
    if (!sku?.trim()) continue;
    byCode.set(posCode(sku), (byCode.get(posCode(sku)) ?? 0) + r.quantity);
  }
  await addEvent(tx, "SALE", orderNumber, [...byCode].map(([code, quantity]) => ({ code, quantity })));
}

const NOT_SENT_YET = ["pending", "confirmed", "processing"];
/** Items of an order that has not left the shop go back into stock unless staff say otherwise. */
export const returnsStockByDefault = (status: string) => NOT_SENT_YET.includes(status);

/**
 * Puts an order's items back into stock, at most once per order. Caller holds lockInventory.
 * `statusBefore` decides whether the POS hears CANCEL (never left the shop) or RETURN.
 */
export async function returnOrderStock(tx: Tx, orderId: string, statusBefore: string): Promise<boolean> {
  const [order] = await tx
    .update(orders)
    .set({ stockReturnedAt: new Date() })
    .where(and(eq(orders.id, orderId), isNull(orders.stockReturnedAt)))
    .returning({ orderNumber: orders.orderNumber });
  if (!order) return false;

  const items = await tx.select().from(orderItems).where(eq(orderItems.orderId, orderId));
  for (const item of items) {
    if (item.variantId) {
      await tx
        .update(productVariants)
        .set({ stock: sql`${productVariants.stock} + ${item.quantity}` })
        .where(eq(productVariants.id, item.variantId));
    } else if (item.productId) {
      await tx
        .update(products)
        .set({ stock: sql`${products.stock} + ${item.quantity}` })
        .where(eq(products.id, item.productId));
    }
  }

  // Exactly what the POS was told was sold, even if a SKU changed since. No SALE = placed before the POS took over.
  const [sale] = await tx
    .select({ lines: posEvents.lines })
    .from(posEvents)
    .where(and(eq(posEvents.reference, order.orderNumber), eq(posEvents.type, "SALE")));
  if (sale) await addEvent(tx, returnsStockByDefault(statusBefore) ? "CANCEL" : "RETURN", order.orderNumber, sale.lines);
  return true;
}

/** Events after `after`, in order. */
export async function listPosEvents(after: number, limit: number) {
  const [state, events, latestSeq] = await Promise.all([
    getPosSyncState(),
    db.select().from(posEvents).where(gt(posEvents.seq, after)).orderBy(asc(posEvents.seq)).limit(limit),
    latestPosSeq(),
  ]);
  return { state, events, latestSeq };
}

export async function latestPosSeq(executor: Tx | typeof db = db) {
  const [row] = await executor.select({ seq: sql<string>`coalesce(max(${posEvents.seq}), 0)` }).from(posEvents);
  return Number(row!.seq);
}

/** Stores a push and applies it. Returns the codes that match no single sellable product here. */
export async function applyPosStockPush(push: PosStockPush): Promise<string[]> {
  return db.transaction(async (tx) => {
    await lockInventory(tx);
    const state = await getPosSyncState(tx);
    if (state.mode !== "pos") throw new PosSyncError("The website manages its own stock", 409);
    if (push.appliedSeq > (await latestPosSeq(tx))) throw new PosSyncError("appliedSeq is ahead of the website's events");
    if (push.appliedSeq < state.appliedSeq) return []; // an old call arriving late

    for (const item of push.items) {
      const row = {
        name: item.name,
        unit: item.unit,
        active: item.active,
        quantity: item.quantity === null ? null : String(item.quantity),
        priceMinor: item.priceMinor,
        oldPriceMinor: item.oldPriceMinor,
        asOfSeq: push.appliedSeq,
        updatedAt: new Date(),
        ...(push.full ? { syncId: push.syncId } : {}),
      };
      await tx
        .insert(posStock)
        .values({ code: item.code, ...row })
        .onConflictDoUpdate({ target: posStock.code, set: row });
      await tx.delete(posBarcodes).where(eq(posBarcodes.code, item.code));
      for (const b of item.barcodes) {
        const barcode = { code: item.code, packQty: String(b.packQty) };
        await tx
          .insert(posBarcodes)
          .values({ barcode: b.code, ...barcode })
          .onConflictDoUpdate({ target: posBarcodes.barcode, set: barcode });
      }
    }

    // A finished full push names every POS product: forget the others (the website's products are never deleted).
    const fullDone = push.full && push.last;
    if (fullDone) await tx.delete(posStock).where(sql`${posStock.syncId} IS DISTINCT FROM ${push.syncId}`);

    await tx
      .update(posSyncState)
      .set({
        appliedSeq: push.appliedSeq,
        lastPushAt: new Date(),
        ...(push.locations ? { locations: push.locations } : {}),
        ...(fullDone ? { lastFullAt: new Date() } : {}),
      })
      .where(eq(posSyncState.id, 1));

    return applyPosStock(tx, push.items.map((i) => i.code));
  });
}

/**
 * Writes the POS figures for these codes onto the website's products: POS quantity minus our own newer sales.
 * Returns the codes that match no single sellable product. Caller holds lockInventory.
 */
async function applyPosStock(tx: Tx, codes: string[]): Promise<string[]> {
  if (codes.length === 0) return [];
  const rows = await tx.select().from(posStock).where(inArray(posStock.code, codes));

  const pending = new Map<string, number>();
  const events = await tx
    .select({ seq: posEvents.seq, type: posEvents.type, lines: posEvents.lines })
    .from(posEvents)
    .where(gt(posEvents.seq, Math.min(...rows.map((r) => r.asOfSeq), Number.MAX_SAFE_INTEGER)));
  const asOf = new Map(rows.map((r) => [r.code, r.asOfSeq]));
  for (const e of events) {
    if (e.type === "COUNT") continue; // counts are for other locations
    for (const l of e.lines) {
      if (e.seq <= (asOf.get(l.code) ?? Infinity)) continue;
      pending.set(l.code, (pending.get(l.code) ?? 0) + (e.type === "SALE" ? l.quantity : -l.quantity));
    }
  }

  const upperVariantSku = sql<string>`upper(trim(${productVariants.sku}))`;
  const upperProductSku = sql<string>`upper(trim(${products.sku}))`;
  const variants = await tx
    .select({ id: productVariants.id, productId: productVariants.productId, code: upperVariantSku })
    .from(productVariants)
    .where(inArray(upperVariantSku, codes));
  const simple = await tx
    .select({
      id: products.id,
      code: upperProductSku,
      hasVariants: sql<boolean>`exists (select 1 from product_variants v where v.product_id = products.id and v.is_active)`,
    })
    .from(products)
    .where(inArray(upperProductSku, codes));

  const unknown: string[] = [];
  const parents = new Set<string>();
  for (const r of rows) {
    const v = variants.filter((x) => x.code === r.code);
    const p = simple.filter((x) => x.code === r.code && !x.hasVariants);
    const stock =
      r.quantity === null
        ? undefined
        : r.active
          ? Math.max(0, Math.floor(Number(r.quantity) - (pending.get(r.code) ?? 0)))
          : 0;
    const price = r.priceMinor === null ? undefined : (r.priceMinor / 100).toFixed(2);

    if (v.length === 1) {
      parents.add(v[0]!.productId);
      if (stock !== undefined || price !== undefined) {
        await tx.update(productVariants).set({ stock, price }).where(eq(productVariants.id, v[0]!.id));
      }
    } else if (v.length === 0 && p.length === 1) {
      if (stock !== undefined || price !== undefined) {
        await tx
          .update(products)
          .set({
            stock,
            price,
            ...(price === undefined
              ? {}
              : { comparePrice: r.oldPriceMinor === null ? null : (r.oldPriceMinor / 100).toFixed(2) }),
            updatedAt: new Date(),
          })
          .where(eq(products.id, p[0]!.id));
      }
    } else {
      unknown.push(r.code); // none, or the same SKU twice
    }
  }

  // Product cards read the parent row: total stock and lowest price of its options. An option without its own price
  // sells at the parent price, so the parent price changes only when every option has one.
  if (parents.size > 0) {
    await tx
      .update(products)
      .set({
        stock: sql`(select coalesce(sum(v.stock), 0) from product_variants v where v.product_id = products.id and v.is_active)`,
        price: sql`coalesce((select case when bool_and(v.price is not null) then min(v.price) end from product_variants v where v.product_id = products.id and v.is_active), products.price)`,
        updatedAt: new Date(),
      })
      .where(inArray(products.id, [...parents]));
  }
  return unknown;
}

/** After a product is saved in the admin: the POS figures win again for the SKUs it knows. */
export async function reapplyPosStock(productId: string) {
  await db.transaction(async (tx) => {
    await lockInventory(tx);
    if ((await getPosSyncState(tx)).mode !== "pos") return;
    await applyPosStock(tx, await posCodesOf(productId, tx));
  });
}

/** The product's SKUs (and its options') whose stock the POS manages right now; `price` = it also sets the web price. */
export async function posManagedCodes(productId: string): Promise<{ code: string; price: boolean }[]> {
  if ((await getPosSyncState()).mode !== "pos") return [];
  const codes = await posCodesOf(productId);
  if (codes.length === 0) return [];
  const rows = await db
    .select({ code: posStock.code, priceMinor: posStock.priceMinor })
    .from(posStock)
    .where(inArray(posStock.code, codes));
  return rows.map((r) => ({ code: r.code, price: r.priceMinor !== null }));
}

async function posCodesOf(productId: string, executor: Tx | typeof db = db) {
  const [p, v] = [
    await executor.select({ sku: products.sku }).from(products).where(eq(products.id, productId)),
    await executor.select({ sku: productVariants.sku }).from(productVariants).where(eq(productVariants.productId, productId)),
  ];
  return [...p, ...v].flatMap((r) => (r.sku?.trim() ? [posCode(r.sku)] : []));
}

export async function setPosToken(tokenHash: string) {
  await db.update(posSyncState).set({ tokenHash }).where(eq(posSyncState.id, 1));
}

export async function setPosMode(mode: "website" | "pos") {
  await db.transaction(async (tx) => {
    await lockInventory(tx);
    const state = await getPosSyncState(tx);
    if (state.mode === mode) return;
    if (mode === "pos") {
      if (!state.tokenHash) throw new PosSyncError("Save the POS token first");
      await tx.delete(posStock); // figures from an earlier connection are out of date; the POS sends all of them again
    }
    await tx.update(posSyncState).set({ mode }).where(eq(posSyncState.id, 1));
  });
}

/** Products that exist on one side only, for the admin. */
export async function listPosMismatches(limit = 200) {
  const notOnWebsite = await db.execute<{ code: string; name: string; total: string }>(sql`
    SELECT s.code, s.name, count(*) OVER () AS total FROM pos_stock s
    WHERE s.active
      AND NOT EXISTS (SELECT 1 FROM product_variants v WHERE upper(trim(v.sku)) = s.code)
      AND NOT EXISTS (SELECT 1 FROM products p WHERE upper(trim(p.sku)) = s.code
                      AND NOT EXISTS (SELECT 1 FROM product_variants v WHERE v.product_id = p.id AND v.is_active))
    ORDER BY s.name LIMIT ${limit}`);
  const notInPos = await db.execute<{ product_id: string; name: string; option: string | null; sku: string | null; total: string }>(sql`
    SELECT x.*, count(*) OVER () AS total FROM (
      SELECT p.id AS product_id, p.name, v.name AS option, v.sku
      FROM products p JOIN product_variants v ON v.product_id = p.id AND v.is_active WHERE p.is_active
      UNION ALL
      SELECT p.id, p.name, NULL, p.sku FROM products p
      WHERE p.is_active AND NOT EXISTS (SELECT 1 FROM product_variants v WHERE v.product_id = p.id AND v.is_active)
    ) x
    WHERE NOT EXISTS (SELECT 1 FROM pos_stock s WHERE s.code = upper(trim(x.sku)))
    ORDER BY x.name, x.option LIMIT ${limit}`);
  return { notOnWebsite: notOnWebsite.rows, notInPos: notInPos.rows };
}
