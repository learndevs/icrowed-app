import { orders } from "@icrowd/database";
import { and, eq, gte, ilike, lt, or, sql, type SQL } from "drizzle-orm";
import { placedAt } from "@/lib/admin-queries";
import { startOfDay, validDay } from "@/lib/date-range";

/** What the orders page and its CSV export read from the address. Anything unknown is ignored. */
export type OrderFilters = {
  q?: string;
  status?: string;
  payment?: string;
  paid?: string;
  from?: string;
  to?: string;
};

const oneOf = <T extends string>(allowed: readonly T[], value: string | undefined) => allowed.find((a) => a === value);

export function readOrderFilters(sp: Record<string, string | string[] | undefined>) {
  const text = (key: string) => (typeof sp[key] === "string" ? sp[key].trim() || undefined : undefined);
  const day = (key: string) => (validDay(text(key)) ? text(key) : undefined);
  return {
    q: text("q")?.slice(0, 100),
    status: oneOf(orders.status.enumValues, text("status")),
    payment: oneOf(orders.paymentMethod.enumValues, text("payment")),
    paid: oneOf(orders.paymentStatus.enumValues, text("paid")),
    from: day("from"),
    to: day("to"),
  } satisfies OrderFilters;
}

export function orderWhere(f: ReturnType<typeof readOrderFilters>): SQL | undefined {
  const conds: (SQL | undefined)[] = [];
  if (f.q) {
    const like = `%${f.q.replace(/[\\%_]/g, "\\$&")}%`;
    // 077 123 4567, 0771234567 and +94771234567 are the same phone.
    const phone = /^[+\d\s()-]+$/.test(f.q) ? f.q.replace(/\D/g, "").replace(/^(0|94)/, "") : "";
    conds.push(
      or(
        ilike(orders.orderNumber, like),
        ilike(orders.customerName, like),
        ilike(orders.customerEmail, like),
        ilike(orders.trackingNumber, like),
        phone.length >= 3 ? sql`regexp_replace(${orders.customerPhone}, '\\D', '', 'g') like ${`%${phone}%`}` : undefined,
      ),
    );
  }
  if (f.status) conds.push(eq(orders.status, f.status));
  if (f.payment) conds.push(eq(orders.paymentMethod, f.payment));
  if (f.paid) conds.push(eq(orders.paymentStatus, f.paid));
  if (f.from) conds.push(gte(placedAt, sql`${startOfDay(f.from).toISOString()}::timestamptz`));
  if (f.to) conds.push(lt(placedAt, sql`${startOfDay(f.to).toISOString()}::timestamptz + interval '1 day'`));
  return and(...conds);
}
