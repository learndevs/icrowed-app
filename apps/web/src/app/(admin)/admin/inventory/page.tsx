import { Card, CardContent } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Pagination } from "@/components/ui/DataTable";
import { pageCount, pageNumber } from "@/lib/pagination";
import { formatPrice } from "@/lib/utils";
import Link from "next/link";
import { db, products, categories } from "@icrowd/database";
import { eq, asc, and } from "drizzle-orm";
import { Button } from "@/components/ui/Button";
import { Pencil } from "lucide-react";

function stockStatus(stock: number, threshold: number) {
  if (stock === 0) return { label: "Out of Stock", variant: "error" as const };
  if (stock <= threshold) return { label: "Low Stock", variant: "warning" as const };
  return { label: "In Stock", variant: "success" as const };
}

const PAGE_SIZE = 20;

export default async function AdminInventoryPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const { page: rawPage } = await searchParams;
  const rows = await db
    .select({
      id: products.id,
      name: products.name,
      sku: products.sku,
      stock: products.stock,
      lowStockThreshold: products.lowStockThreshold,
      price: products.price,
      isActive: products.isActive,
      categoryName: categories.name,
    })
    .from(products)
    .leftJoin(categories, eq(products.categoryId, categories.id))
    .where(eq(products.isActive, true))
    .orderBy(asc(products.stock), asc(products.id));
  const page = Math.min(pageNumber(rawPage), pageCount(rows.length, PAGE_SIZE));

  const inStock    = rows.filter((p) => p.stock > (p.lowStockThreshold ?? 5));
  const lowStock   = rows.filter((p) => p.stock > 0 && p.stock <= (p.lowStockThreshold ?? 5));
  const outOfStock = rows.filter((p) => p.stock === 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-bold">
          Inventory{" "}
          <span className="text-sm font-normal text-[var(--muted)]">({rows.length} active products)</span>
        </h2>
        <div className="flex gap-2">
          <Link href="/admin/inventory/count">
            <Button size="sm" variant="outline">Store count</Button>
          </Link>
          <Link href="/admin/inventory/pos">
            <Button size="sm" variant="outline">POS connection</Button>
          </Link>
        </div>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-3 gap-3 sm:gap-4">
        {[
          { label: "In Stock",      value: inStock.length,    color: "text-green-600 bg-green-50" },
          { label: "Low Stock",     value: lowStock.length,   color: "text-amber-600 bg-amber-50" },
          { label: "Out of Stock",  value: outOfStock.length, color: "text-red-600 bg-red-50" },
        ].map((s) => (
          <Card key={s.label}>
            <CardContent className={`h-full text-center py-4 rounded-2xl ${s.color}`}>
              <p className="text-2xl sm:text-3xl font-bold">{s.value}</p>
              <p className="text-sm font-medium mt-1">{s.label}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        {rows.length === 0 ? (
          <div className="p-10 text-center text-sm text-[var(--muted)]">No products found.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="card-table w-full text-sm">
              <thead className="bg-[var(--surface)]">
                <tr className="text-left text-xs text-[var(--muted)] border-b border-[var(--border)]">
                  <th className="px-4 py-3 font-medium">Product</th>
                  <th className="px-4 py-3 font-medium">SKU</th>
                  <th className="px-4 py-3 font-medium">Category</th>
                  <th className="px-4 py-3 font-medium">Stock</th>
                  <th className="px-4 py-3 font-medium">Threshold</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Price</th>
                  <th className="px-4 py-3 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE).map((p) => {
                  const { label, variant } = stockStatus(p.stock, p.lowStockThreshold ?? 5);
                  return (
                    <tr key={p.id} className={`hover:bg-[var(--surface)] ${p.stock === 0 ? "bg-red-50/40" : ""}`}>
                      <td className="px-4 py-3 font-medium">{p.name}</td>
                      <td data-label="SKU" className="px-4 py-3 font-mono text-xs text-[var(--muted)]">{p.sku ?? "—"}</td>
                      <td data-label="Category" className="px-4 py-3">
                        {p.categoryName
                          ? <Badge variant="default">{p.categoryName}</Badge>
                          : <span className="text-[var(--muted)]">—</span>}
                      </td>
                      <td data-label="Stock" className="px-4 py-3 font-bold text-base">{p.stock}</td>
                      <td data-label="Threshold" className="px-4 py-3 text-[var(--muted)]">{p.lowStockThreshold ?? 5}</td>
                      <td data-label="Status" className="px-4 py-3"><Badge variant={variant}>{label}</Badge></td>
                      <td data-label="Price" className="px-4 py-3">{formatPrice(Number(p.price))}</td>
                      <td data-actions className="px-4 py-3">
                        <Link href={`/admin/products/${p.id}/edit`}>
                          <Button size="sm" variant="outline">
                            <Pencil className="w-3 h-3" /> Edit
                          </Button>
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {rows.length > 0 && (
          <div className="border-t border-[var(--border)] px-4 pb-3">
            <Pagination page={page} pageSize={PAGE_SIZE} total={rows.length} basePath="/admin/inventory" />
          </div>
        )}
      </Card>
    </div>
  );
}
