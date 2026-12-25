import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Pagination } from "@/components/ui/DataTable";
import { orderWhere, readOrderFilters, type OrderFilters } from "@/lib/order-filters";
import { pageCount, pageNumber } from "@/lib/pagination";
import { formatPrice, formatDate } from "@/lib/utils";
import { paymentMethodLabel } from "@/lib/invoice";
import Link from "next/link";
import { db, orders } from "@icrowd/database";
import { desc } from "drizzle-orm";
import { Download } from "lucide-react";

const STATUS_BADGE: Record<string, "default" | "primary" | "success" | "warning" | "error"> = {
  pending: "warning",
  confirmed: "primary",
  processing: "primary",
  shipped: "default",
  delivered: "success",
  cancelled: "error",
  refunded: "error",
};

const PAGE_SIZE = 20;

const PAYMENT_BADGE: Record<string, "default" | "primary" | "success" | "warning" | "error"> = {
  stripe: "primary",
  payhere: "primary",
  bank_transfer: "warning",
  cash_on_delivery: "success",
};

const PAYMENT_SHORT_LABEL: Record<string, string> = {
  stripe: "Card",
  payhere: "PayHere",
  bank_transfer: "Bank Transfer",
  cash_on_delivery: "COD",
};

const PAYMENT_STATUS_LABEL: Record<string, string> = {
  pending: "Not paid",
  paid: "Paid",
  failed: "Failed",
  refunded: "Refunded",
};

const field = "h-10 min-w-0 px-3 rounded-lg border border-[var(--border)] bg-white text-sm";

export default async function AdminOrdersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const filters = readOrderFilters(sp);
  const { status, ...rest } = filters;
  const filtered = Object.values(rest).some(Boolean);
  const href = (path: string, f: OrderFilters) => {
    const q = new URLSearchParams(Object.entries(f).filter((e): e is [string, string] => Boolean(e[1])));
    return q.size ? `${path}?${q}` : path;
  };

  const where = orderWhere(filters);
  const total = await db.$count(orders, where);
  const page = Math.min(pageNumber(typeof sp.page === "string" ? sp.page : null), pageCount(total, PAGE_SIZE));

  const rows = await db.query.orders.findMany({
    where,
    // The id settles ties, so no order shows on two pages or on none.
    orderBy: [desc(orders.createdAt), desc(orders.id)],
    limit: PAGE_SIZE,
    offset: (page - 1) * PAGE_SIZE,
  });

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h2 className="text-xl font-bold">
          Orders{" "}
          <span className="text-sm font-normal text-[var(--muted)]">({total})</span>
        </h2>

        <div className="flex items-center gap-2">
          <a
            href={href("/api/admin/orders/export", filters)}
            className="inline-flex items-center h-8 px-3 rounded-lg text-xs font-medium bg-white border border-[var(--border)] hover:bg-[var(--surface)]"
          >
            Export CSV
          </a>
          <Link href="/admin/orders/new">
            <Button size="sm">+ New Order</Button>
          </Link>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {(["All", ...orders.status.enumValues] as const).map((s) => {
          const active = s === "All" ? !status : status === s;
          return (
            <Link
              key={s}
              href={href("/admin/orders", { ...rest, status: s === "All" ? undefined : s })}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors capitalize ${
                active
                  ? "bg-[var(--color-primary)] text-white border-transparent"
                  : "border-[var(--border)] hover:border-[var(--color-primary)] hover:text-[var(--color-primary)]"
              }`}
            >
              {s}
            </Link>
          );
        })}
      </div>

      {/* The key gives the boxes fresh values when the address changes. */}
      <form key={JSON.stringify(filters)} action="/admin/orders" className="grid grid-cols-2 items-end gap-3 sm:flex sm:flex-wrap">
        {status && <input type="hidden" name="status" value={status} />}
        <input
          type="search"
          name="q"
          defaultValue={filters.q}
          aria-label="Search orders"
          placeholder="Order no, name, phone, email, tracking…"
          className={`${field} col-span-2 min-w-0 sm:min-w-[220px] flex-1`}
        />
        <select name="payment" defaultValue={filters.payment ?? ""} aria-label="Payment method" className={field}>
          <option value="">All payment methods</option>
          {orders.paymentMethod.enumValues.map((m) => (
            <option key={m} value={m}>{PAYMENT_SHORT_LABEL[m] ?? m}</option>
          ))}
        </select>
        <select name="paid" defaultValue={filters.paid ?? ""} aria-label="Payment status" className={field}>
          <option value="">Paid and not paid</option>
          {orders.paymentStatus.enumValues.map((m) => (
            <option key={m} value={m}>{PAYMENT_STATUS_LABEL[m] ?? m}</option>
          ))}
        </select>
        <label className="text-xs text-[var(--muted)]">
          From <input type="date" name="from" defaultValue={filters.from} className={`${field} w-full sm:w-auto text-[var(--foreground)]`} />
        </label>
        <label className="text-xs text-[var(--muted)]">
          To <input type="date" name="to" defaultValue={filters.to} className={`${field} w-full sm:w-auto text-[var(--foreground)]`} />
        </label>
        <Button type="submit">Search</Button>
        {filtered && (
          <Link href={href("/admin/orders", { status })} className="h-10 inline-flex items-center text-sm text-[var(--color-primary)] hover:underline">
            Clear
          </Link>
        )}
      </form>

      <Card>
        {rows.length === 0 ? (
          <div className="p-10 text-center text-sm text-[var(--muted)]">No orders found.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="card-table w-full text-sm">
              <thead className="bg-[var(--surface)]">
                <tr className="text-left text-xs text-[var(--muted)] border-b border-[var(--border)]">
                  <th className="px-4 py-3 font-medium">Order #</th>
                  <th className="px-4 py-3 font-medium">Customer</th>
                  <th className="px-4 py-3 font-medium">Total</th>
                  <th className="px-4 py-3 font-medium">Payment</th>
                  <th className="px-4 py-3 font-medium">Tracking</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Date</th>
                  <th className="px-4 py-3 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {rows.map((o) => (
                  <tr key={o.id} className="hover:bg-[var(--surface)]">
                    <td className="px-4 py-3">
                      <Link
                        href={`/admin/orders/${o.id}`}
                        className="text-[var(--color-primary)] hover:underline font-mono text-xs"
                      >
                        {o.orderNumber}
                      </Link>
                    </td>
                    <td data-label="Customer" className="px-4 py-3">
                      <p className="font-medium">{o.customerName}</p>
                      <p className="text-xs text-[var(--muted)]">{o.customerPhone}</p>
                    </td>
                    <td data-label="Total" className="px-4 py-3 font-semibold">{formatPrice(Number(o.total))}</td>
                    <td data-label="Payment" className="px-4 py-3">
                      <Badge
                        variant={PAYMENT_BADGE[o.paymentMethod] ?? "default"}
                        title={paymentMethodLabel(o.paymentMethod)}
                      >
                        {PAYMENT_SHORT_LABEL[o.paymentMethod] ?? o.paymentMethod}
                      </Badge>
                    </td>
                    <td data-label="Tracking" className="px-4 py-3 font-mono text-xs text-[var(--muted)]">
                      {o.trackingNumber || "—"}
                    </td>
                    <td data-label="Status" className="px-4 py-3">
                      <Badge variant={STATUS_BADGE[o.status] ?? "default"}>{o.status}</Badge>
                    </td>
                    <td data-label="Date" className="px-4 py-3 text-[var(--muted)]">{formatDate(o.createdAt)}</td>
                    <td data-actions className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <Link href={`/admin/orders/${o.id}`}>
                          <Button size="sm" variant="outline">View</Button>
                        </Link>
                        <a
                          href={`/api/admin/orders/${o.id}/invoice`}
                          className="inline-flex h-8 items-center justify-center gap-1.5 rounded-lg border border-[var(--border)] bg-white px-3 text-sm font-medium text-[var(--foreground)] transition-all duration-200 hover:bg-[var(--surface)]"
                        >
                          <Download className="w-3 h-3" />
                          Invoice
                        </a>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {total > 0 && (
          <div className="border-t border-[var(--border)] px-4 pb-3">
            <Pagination
              page={page}
              pageSize={PAGE_SIZE}
              total={total}
              basePath="/admin/orders"
              searchParams={filters}
            />
          </div>
        )}
      </Card>
    </div>
  );
}
