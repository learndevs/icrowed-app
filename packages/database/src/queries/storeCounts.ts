import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "../db";
import { posBarcodes, posEvents, posStock, storeCounts, storeCountScans } from "../schema";
import { getPosSyncState, lockInventory, PosSyncError } from "./posSync";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

export type CountLine = { code: string; name: string; unit: string; quantity: number };
export type CountInput = {
  id: string;
  code: string;
  /** add: how many packs / pieces this scan adds. set: the line's new total. */
  quantity: number;
  set?: boolean;
};

/** The locked draft, so a scan can't slip in while the count is being submitted. */
async function lockDraft(tx: Tx, id: number) {
  const [count] = await tx.select().from(storeCounts).where(eq(storeCounts.id, id)).for("update");
  if (!count) throw new PosSyncError("Count not found", 404);
  if (count.status !== "draft") throw new PosSyncError("This count was already submitted", 409);
  return count;
}

/** Opens a count for a location, or joins the one already open there. */
export async function openStoreCount(location: string, by: string) {
  const state = await getPosSyncState();
  if (state.mode !== "pos") throw new PosSyncError("Connect the POS first", 409);
  const place = state.locations.find((l) => l.code === location);
  if (!place) throw new PosSyncError("Choose a store from the list");
  await db
    .insert(storeCounts)
    .values({ location: place.code, locationName: place.name, createdBy: by })
    .onConflictDoNothing();
  const [count] = await db
    .select({ id: storeCounts.id })
    .from(storeCounts)
    .where(and(eq(storeCounts.location, place.code), eq(storeCounts.status, "draft")));
  if (!count) throw new PosSyncError("Try again", 409);
  return count.id;
}

export async function getStoreCount(id: number) {
  const [count] = await db.select().from(storeCounts).where(eq(storeCounts.id, id));
  return count ? { ...count, lines: await countLines(db, id) } : null;
}

/** Latest first. */
async function countLines(executor: Tx | typeof db, countId: number): Promise<CountLine[]> {
  const total = sql<string>`sum(${storeCountScans.quantity})`;
  const rows = await executor
    .select({ code: storeCountScans.code, name: posStock.name, unit: posStock.unit, total })
    .from(storeCountScans)
    .leftJoin(posStock, eq(posStock.code, storeCountScans.code))
    .where(eq(storeCountScans.countId, countId))
    .groupBy(storeCountScans.code, posStock.name, posStock.unit)
    .orderBy(desc(sql`max(${storeCountScans.at})`));
  return rows.map((r) => ({ code: r.code, name: r.name ?? r.code, unit: r.unit ?? "EA", quantity: Number(r.total) }));
}

/** A scanned or typed code: barcode (UPC-A and EAN-13 forms alike), else product code. */
async function findCode(executor: Tx, typed: string) {
  const code = typed.trim().toUpperCase();
  const forms = [code];
  if (/^\d{12}$/.test(code)) forms.push(`0${code}`);
  if (/^0\d{12}$/.test(code)) forms.push(code.slice(1));
  const hits = await executor
    .select({ barcode: posBarcodes.barcode, code: posBarcodes.code, packQty: posBarcodes.packQty })
    .from(posBarcodes)
    .where(inArray(posBarcodes.barcode, forms));
  const hit = hits.find((h) => h.barcode === code) ?? hits[0];
  const [product] = await executor.select().from(posStock).where(eq(posStock.code, hit?.code ?? code));
  if (!product) throw new PosSyncError(`No product with code ${code}`, 404);
  if (product.quantity === null) throw new PosSyncError(`${product.name} does not track stock in the POS`, 409);
  return { product, pack: hit ? Number(hit.packQty) : 1 };
}

/** Adds a scan or sets a line's total. Sending the same `id` again changes nothing. */
export async function recordCountScan(countId: number, input: CountInput): Promise<CountLine> {
  return db.transaction(async (tx) => {
    await lockDraft(tx, countId);
    const { product, pack } = await findCode(tx, input.code);
    const total = async () => {
      const [row] = await tx
        .select({ q: sql<string>`coalesce(sum(${storeCountScans.quantity}), 0)` })
        .from(storeCountScans)
        .where(and(eq(storeCountScans.countId, countId), eq(storeCountScans.code, product.code)));
      return Number(row!.q);
    };
    const quantity = input.set ? input.quantity - (await total()) : input.quantity * pack;
    if (product.unit === "EA" && !Number.isInteger(quantity)) throw new PosSyncError("Whole numbers only for this product");
    await tx
      .insert(storeCountScans)
      .values({ id: input.id, countId, code: product.code, quantity: quantity.toFixed(3) })
      .onConflictDoNothing();
    const now = await total();
    if (now < 0) throw new PosSyncError("A count can't be below 0");
    return { code: product.code, name: product.name, unit: product.unit, quantity: now };
  });
}

/** Takes a line out of the count, as if it was never scanned. */
export async function removeCountLine(countId: number, code: string) {
  await db.transaction(async (tx) => {
    await lockDraft(tx, countId);
    await tx.delete(storeCountScans).where(and(eq(storeCountScans.countId, countId), eq(storeCountScans.code, code)));
  });
}

export async function discardStoreCount(countId: number) {
  await db.transaction(async (tx) => {
    await lockDraft(tx, countId);
    await tx.delete(storeCounts).where(eq(storeCounts.id, countId));
  });
}

/** Sends the count to the POS. full = tracked products that were not scanned count as 0. */
export async function submitStoreCount(countId: number, opts: { full: boolean; by: string; byEmail: string }) {
  await db.transaction(async (tx) => {
    await lockInventory(tx);
    const count = await lockDraft(tx, countId);
    if ((await getPosSyncState(tx)).mode !== "pos") throw new PosSyncError("The POS connection is off", 409);
    const lines = await countLines(tx, countId);
    if (lines.length === 0) throw new PosSyncError("Scan at least one product first");
    const [event] = await tx
      .insert(posEvents)
      .values({
        type: "COUNT",
        reference: `COUNT-${count.id}`,
        location: count.location,
        fullCount: opts.full,
        countedBy: opts.by.slice(0, 120),
        lines: lines.map(({ code, quantity }) => ({ code, quantity })),
      })
      .returning({ seq: posEvents.seq });
    await tx
      .update(storeCounts)
      .set({ status: "submitted", fullCount: opts.full, submittedBy: opts.byEmail, submittedAt: new Date(), eventSeq: event!.seq })
      .where(eq(storeCounts.id, countId));
  });
}

export async function listStoreCounts(limit = 30) {
  const [state, rows] = await Promise.all([
    getPosSyncState(),
    db
      .select({
        count: storeCounts,
        products: sql<number>`(select count(distinct s.code) from store_count_scans s where s.count_id = store_counts.id)::int`,
      })
      .from(storeCounts)
      .orderBy(desc(storeCounts.id))
      .limit(limit),
  ]);
  return rows.map(({ count, products }) => ({
    ...count,
    products,
    collected: count.eventSeq !== null && count.eventSeq <= state.appliedSeq,
  }));
}

/** How many tracked products a full count would cover. */
export async function countTrackedPosProducts() {
  const [row] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(posStock)
    .where(and(eq(posStock.active, true), sql`${posStock.quantity} is not null`));
  return row!.n;
}
