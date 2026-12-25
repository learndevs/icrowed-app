import { createHash, timingSafeEqual } from "node:crypto";
import type { PosStockItem, PosStockPush } from "@icrowd/database/queries";

/** Pure parts of the POS connection (Website Sync API version 1). Checked by pos-sync.check.ts. */

export const MAX_ITEMS = 500;
const MAX_PRICE_MINOR = 9_999_999_999; // products.price is numeric(10,2)
const CODE = /^[A-Z0-9][A-Z0-9._/-]{0,29}$/;

export class BadPush extends Error {}

export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

export function tokenMatches(authorization: string | null, tokenHash: string | null): boolean {
  const token = authorization?.match(/^Bearer (\S+)$/)?.[1];
  if (!token || !tokenHash) return false;
  return timingSafeEqual(Buffer.from(hashToken(token)), Buffer.from(tokenHash));
}

/** ?after= and ?limit= of GET /events. */
export function eventRange(after: string | null, limit: string | null) {
  const a = Number(after ?? 0);
  if (!Number.isSafeInteger(a) || a < 0) throw new BadPush("after must be a whole number");
  const l = Number(limit ?? 200);
  return { after: a, limit: Number.isInteger(l) ? Math.min(Math.max(l, 1), 500) : 200 };
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

function text(v: unknown, field: string, max: number): string {
  if (typeof v !== "string" || !v.trim() || v.length > max) throw new BadPush(`${field} must be text up to ${max} characters`);
  return v.trim();
}

function code(v: unknown, field: string): string {
  const c = text(v, field, 30).toUpperCase();
  if (!CODE.test(c)) throw new BadPush(`${field} is not a valid product code: ${c}`);
  return c;
}

function money(v: unknown, field: string): number | null {
  if (v === null || v === undefined) return null;
  if (!Number.isSafeInteger(v) || (v as number) <= 0 || (v as number) > MAX_PRICE_MINOR) {
    throw new BadPush(`${field} must be a whole number of cents above 0, or null`);
  }
  return v as number;
}

function quantity(v: unknown, field: string): number {
  if (typeof v !== "number" || !Number.isFinite(v) || Math.abs(v) > 1e9) throw new BadPush(`${field} must be a number`);
  return v;
}

function parseItem(v: unknown, i: number): PosStockItem {
  const at = `items[${i}]`;
  if (!isObj(v)) throw new BadPush(`${at} must be an object`);
  if (v.quantity === undefined) throw new BadPush(`${at}.quantity is missing (null = stock not tracked)`);
  if (v.active !== undefined && typeof v.active !== "boolean") throw new BadPush(`${at}.active must be true or false`);
  const barcodes = v.barcodes ?? [];
  if (!Array.isArray(barcodes) || barcodes.length > 50) throw new BadPush(`${at}.barcodes must be a list of up to 50`);
  const priceMinor = money(v.priceMinor, `${at}.priceMinor`);
  const oldPriceMinor = money(v.oldPriceMinor, `${at}.oldPriceMinor`);
  return {
    code: code(v.code, `${at}.code`),
    name: text(v.name, `${at}.name`, 255),
    unit: v.unit === undefined ? "EA" : text(v.unit, `${at}.unit`, 12),
    active: v.active !== false,
    quantity: v.quantity === null ? null : quantity(v.quantity, `${at}.quantity`),
    priceMinor,
    // An "old" price that is not higher would show a fake discount.
    oldPriceMinor: priceMinor !== null && oldPriceMinor !== null && oldPriceMinor > priceMinor ? oldPriceMinor : null,
    barcodes: barcodes.map((b, n) => {
      if (!isObj(b)) throw new BadPush(`${at}.barcodes[${n}] must be an object`);
      const packQty = b.packQty === undefined ? 1 : quantity(b.packQty, `${at}.barcodes[${n}].packQty`);
      if (packQty <= 0) throw new BadPush(`${at}.barcodes[${n}].packQty must be above 0`);
      return { code: text(b.code, `${at}.barcodes[${n}].code`, 60).toUpperCase(), packQty };
    }),
  };
}

export function parseStockPush(body: unknown): PosStockPush {
  if (!isObj(body)) throw new BadPush("Send a JSON object");
  if (!Array.isArray(body.items)) throw new BadPush("items must be a list");
  if (!Number.isSafeInteger(body.appliedSeq) || (body.appliedSeq as number) < 0) {
    throw new BadPush("appliedSeq must be a whole number");
  }
  const items = body.items.map(parseItem);
  if (new Set(items.map((i) => i.code)).size !== items.length) throw new BadPush("A product code is in items twice");

  let locations: PosStockPush["locations"];
  if (body.locations !== undefined) {
    if (!Array.isArray(body.locations) || body.locations.length > 100) throw new BadPush("locations must be a list of up to 100");
    locations = body.locations.map((l, i) => {
      if (!isObj(l)) throw new BadPush(`locations[${i}] must be an object`);
      return { code: text(l.code, `locations[${i}].code`, 20).toUpperCase(), name: text(l.name, `locations[${i}].name`, 60) };
    });
  }
  return {
    syncId: text(body.syncId, "syncId", 60),
    full: body.full === true,
    last: body.last === true,
    appliedSeq: body.appliedSeq as number,
    items,
    locations,
  };
}
