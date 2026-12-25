import { NextRequest, NextResponse } from "next/server";
import { db, orders } from "@icrowd/database";
import { desc } from "drizzle-orm";
import { requireAdmin } from "@/lib/admin";
import { orderWhere, readOrderFilters } from "@/lib/order-filters";

function csvEscape(v: unknown): string {
  if (v == null) return "";
  const s = String(v);
  if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export async function GET(req: NextRequest) {
  const auth = await requireAdmin();
  if (auth instanceof NextResponse) return auth;

  const where = orderWhere(readOrderFilters(Object.fromEntries(req.nextUrl.searchParams)));

  const rows = await db
    .select()
    .from(orders)
    .where(where)
    .orderBy(desc(orders.createdAt))
    .limit(10000);

  const header = [
    "orderNumber",
    "createdAt",
    "status",
    "customerName",
    "customerEmail",
    "customerPhone",
    "subtotal",
    "shippingCost",
    "discount",
    "total",
    "paymentMethod",
    "paymentStatus",
    "couponCode",
    "trackingNumber",
    "courierName",
    "shippingCity",
    "shippingDistrict",
  ];

  const lines = [header.join(",")];
  for (const o of rows) {
    lines.push(
      [
        o.orderNumber,
        o.createdAt?.toISOString?.() ?? o.createdAt,
        o.status,
        o.customerName,
        o.customerEmail,
        o.customerPhone,
        o.subtotal,
        o.shippingCost,
        o.discount,
        o.total,
        o.paymentMethod,
        o.paymentStatus,
        o.couponCode ?? "",
        o.trackingNumber ?? "",
        o.courierName ?? "",
        o.shippingCity,
        o.shippingDistrict,
      ]
        .map(csvEscape)
        .join(",")
    );
  }

  const csv = lines.join("\n");
  const stamp = new Date().toISOString().slice(0, 10);
  return new Response(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="orders-${stamp}.csv"`,
    },
  });
}
