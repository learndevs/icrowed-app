import {
  db,
  orders,
  orderItems,
  products,
  profiles,
} from "@icrowd/database";
import { and, count, desc, eq, gt, gte, lte, sql, sum } from "drizzle-orm";

import { daysInRange, STORE_TIME_ZONE } from "@/lib/date-range";

export type Range = { from: Date; to: Date };

// orders.created_at has no time zone and is filled by Postgres now(), so it holds the database's own local time.
// The cast reads it back in that same zone, which keeps days right whether the database runs in UTC or Colombo.
export const placedAt = sql`${orders.createdAt}::timestamptz`;
const orderDay = sql<string>`to_char(${placedAt} at time zone ${sql.raw(`'${STORE_TIME_ZONE}'`)}, 'YYYY-MM-DD')`;
const placedIn = (r: Range) =>
  sql`${placedAt} between ${r.from.toISOString()}::timestamptz and ${r.to.toISOString()}::timestamptz`;
const FILL_DAYS_UP_TO = 366;

export async function getKpis(range: Range) {
  const [revenueRow, orderCountRow, refundsRow, newCustomersRow] = await Promise.all([
    db
      .select({ total: sum(orders.total), count: count() })
      .from(orders)
      .where(
        and(
          placedIn(range),
          sql`${orders.status} not in ('cancelled','refunded')`
        )
      ),
    db
      .select({ count: count() })
      .from(orders)
      .where(
        and(
          placedIn(range)
        )
      ),
    db
      .select({ count: count(), total: sum(orders.total) })
      .from(orders)
      .where(
        and(
          placedIn(range),
          eq(orders.status, "refunded")
        )
      ),
    db
      .select({ count: count() })
      .from(profiles)
      .where(
        and(
          gte(profiles.createdAt, range.from),
          lte(profiles.createdAt, range.to),
          eq(profiles.role, "customer")
        )
      ),
  ]);

  const revenue = Number(revenueRow[0]?.total ?? 0);
  const ordersCount = Number(orderCountRow[0]?.count ?? 0);
  const refundCount = Number(refundsRow[0]?.count ?? 0);
  const newCustomers = Number(newCustomersRow[0]?.count ?? 0);
  // Cancelled and refunded orders are not in the revenue, so they must not be in its average either.
  const paidFor = Number(revenueRow[0]?.count ?? 0);
  const aov = paidFor > 0 ? revenue / paidFor : 0;
  const refundRate = ordersCount > 0 ? (refundCount / ordersCount) * 100 : 0;
  return { revenue, ordersCount, droppedCount: ordersCount - paidFor, aov, refundCount, refundRate, newCustomers };
}

export async function getRevenueDaily(range: Range) {
  const rows = await db
    .select({
      day: orderDay,
      revenue: sql<string>`coalesce(sum(${orders.total}),0)`,
      orderCount: sql<number>`count(*)::int`,
    })
    .from(orders)
    .where(
      and(
        placedIn(range),
        sql`${orders.status} not in ('cancelled','refunded')`
      )
    )
    .groupBy(orderDay)
    .orderBy(orderDay);

  const found = new Map(
    rows.map((r) => [r.day, { day: r.day, revenue: Number(r.revenue), orderCount: Number(r.orderCount) }]),
  );
  const days = daysInRange(range);
  if (rows.length === 0 || days.length > FILL_DAYS_UP_TO) return [...found.values()];
  return days.map((day) => found.get(day) ?? { day, revenue: 0, orderCount: 0 });
}

export async function getOrdersByStatus(range: Range) {
  const rows = await db
    .select({
      status: orders.status,
      count: sql<number>`count(*)::int`,
    })
    .from(orders)
    .where(
      and(
        placedIn(range)
      )
    )
    .groupBy(orders.status);
  return rows.map((r) => ({ status: r.status, count: Number(r.count) }));
}

export async function getPaymentMethodSplit(range: Range) {
  const rows = await db
    .select({
      method: orders.paymentMethod,
      count: sql<number>`count(*)::int`,
      total: sql<string>`coalesce(sum(${orders.total}),0)`,
    })
    .from(orders)
    .where(
      and(
        placedIn(range),
        sql`${orders.status} not in ('cancelled','refunded')`
      )
    )
    .groupBy(orders.paymentMethod);
  return rows.map((r) => ({
    method: r.method,
    count: Number(r.count),
    total: Number(r.total),
  }));
}

export async function getTopProducts(range: Range, limit = 10) {
  const rows = await db
    .select({
      productId: orderItems.productId,
      productName: orderItems.productName,
      qty: sql<number>`sum(${orderItems.quantity})::int`,
      revenue: sql<string>`coalesce(sum(${orderItems.subtotal}),0)`,
    })
    .from(orderItems)
    .innerJoin(orders, eq(orders.id, orderItems.orderId))
    .where(
      and(
        placedIn(range),
        sql`${orders.status} not in ('cancelled','refunded')`
      )
    )
    .groupBy(orderItems.productId, orderItems.productName)
    .orderBy(desc(sql`sum(${orderItems.subtotal})`))
    .limit(limit);
  return rows.map((r) => ({
    productId: r.productId,
    productName: r.productName,
    qty: Number(r.qty),
    revenue: Number(r.revenue),
  }));
}

export async function getTopCustomers(range: Range, limit = 10) {
  const rows = await db
    .select({
      userId: orders.userId,
      customerName: orders.customerName,
      customerEmail: orders.customerEmail,
      orderCount: sql<number>`count(*)::int`,
      revenue: sql<string>`coalesce(sum(${orders.total}),0)`,
    })
    .from(orders)
    .where(
      and(
        placedIn(range),
        sql`${orders.status} not in ('cancelled','refunded')`
      )
    )
    .groupBy(orders.userId, orders.customerName, orders.customerEmail)
    .orderBy(desc(sql`sum(${orders.total})`))
    .limit(limit);
  return rows.map((r) => ({
    userId: r.userId,
    customerName: r.customerName,
    customerEmail: r.customerEmail,
    orderCount: Number(r.orderCount),
    revenue: Number(r.revenue),
  }));
}

export async function getLowStockProducts(limit = 20) {
  return db
    .select({
      id: products.id,
      name: products.name,
      sku: products.sku,
      stock: products.stock,
      threshold: products.lowStockThreshold,
      price: products.price,
    })
    .from(products)
    .where(
      and(
        eq(products.isActive, true),
        gt(products.stock, 0),
        lte(products.stock, products.lowStockThreshold)
      )
    )
    .orderBy(products.stock)
    .limit(limit);
}

export async function getOutOfStockCount() {
  const [r] = await db
    .select({ count: count() })
    .from(products)
    .where(and(eq(products.isActive, true), eq(products.stock, 0)));
  return Number(r?.count ?? 0);
}

export async function getRecentOrders(limit = 5) {
  return db
    .select({
      id: orders.id,
      orderNumber: orders.orderNumber,
      customerName: orders.customerName,
      total: orders.total,
      status: orders.status,
      day: orderDay,
    })
    .from(orders)
    .orderBy(desc(orders.createdAt))
    .limit(limit);
}

/** Work waiting right now, whatever dates the dashboard shows. */
export async function getWaitingCounts() {
  const [[o], [p]] = await Promise.all([
    db
      .select({
        pending: sql<number>`count(*) filter (where ${orders.status} = 'pending')::int`,
        confirmed: sql<number>`count(*) filter (where ${orders.status} = 'confirmed')::int`,
      })
      .from(orders),
    db
      .select({
        active: sql<number>`count(*)::int`,
        out: sql<number>`count(*) filter (where ${products.stock} <= 0)::int`,
        low: sql<number>`count(*) filter (where ${products.stock} > 0 and ${products.stock} <= ${products.lowStockThreshold})::int`,
      })
      .from(products)
      .where(eq(products.isActive, true)),
  ]);
  return { ...o, ...p };
}
