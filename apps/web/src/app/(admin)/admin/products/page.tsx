"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { Pagination } from "@/components/ui/DataTable";
import { pageCount, pageNumber } from "@/lib/pagination";
import { formatPrice } from "@/lib/utils";
import { Plus, Pencil, Trash2 } from "lucide-react";
import Link from "next/link";

interface ProductRow {
  id: string;
  name: string;       
  sku: string | null;
  price: string;
  stock: number;
  lowStockThreshold: number | null;
  isActive: boolean;
  categoryName: string | null;
  brandName: string | null;
}

interface Category { id: string; name: string; }

const PAGE_SIZE = 20;
const FILTERS = ["search", "categoryId", "brandId", "isActive", "stock"] as const;
type Filters = Record<(typeof FILTERS)[number], string>;

/** The page or API address for these filters, leaving out the empty ones. */
function withFilters(path: string, filters: Filters, more?: Record<string, string>) {
  const q = new URLSearchParams(Object.entries({ ...filters, ...more }).filter(([, v]) => v));
  return q.size ? `${path}?${q}` : path;
}


export default function AdminProductsPage() {
  const router = useRouter();
  const params = useSearchParams();
  // The address holds the page and filters, so Refresh and Back return to the same list.
  const page = pageNumber(params.get("page"));
  const filters = Object.fromEntries(FILTERS.map((k) => [k, params.get(k) ?? ""])) as Filters;
  const { search } = filters;
  const filterKey = new URLSearchParams(filters).toString();

  const [products, setProducts] = useState<ProductRow[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [brands, setBrands] = useState<Category[]>([]);
  const [total, setTotal] = useState(0);
  const [searchText, setSearchText] = useState(search);
  const sentSearch = useRef(search);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [loading, setLoading] = useState(true);
  const [reload, setReload] = useState(0);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/categories?all=true")
      .then((r) => r.json())
      .then(setCategories)
      .catch(() => {});
    fetch("/api/brands?all=true")
      .then((r) => r.json())
      .then(setBrands)
      .catch(() => {});
  }, []);

  useEffect(() => {
    const stop = new AbortController();
    const wanted = Object.fromEntries(new URLSearchParams(filterKey)) as Filters;
    setLoading(true);
    fetch(withFilters("/api/products", wanted, { page: String(page), limit: String(PAGE_SIZE) }), { signal: stop.signal })
      .then(async (res) => {
        if (!res.ok) throw new Error();
        const data = await res.json();
        const last = pageCount(data.total, PAGE_SIZE);
        // The last product on the last page was deleted, or the address asks for a page that is not there.
        if (page > last) return router.replace(withFilters("/admin/products", wanted, { page: String(last) }));
        setProducts(data.data);
        setTotal(data.total);
        setLoading(false);
      })
      .catch(() => {
        if (stop.signal.aborted) return;
        setError("Could not load the products. Refresh the page to try again.");
        setLoading(false);
      });
    return () => stop.abort();
  }, [router, filterKey, page, reload]);

  // Search once the typing pauses.
  function handleSearch(text: string) {
    setSearchText(text);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      sentSearch.current = text.trim();
      router.replace(withFilters("/admin/products", { ...filters, search: text.trim() }));
    }, 300);
  }

  function setFilter(change: Partial<Filters>) {
    clearTimeout(timer.current);
    const next = { ...filters, search: searchText.trim(), ...change };
    sentSearch.current = next.search;
    setSearchText(next.search);
    router.replace(withFilters("/admin/products", next));
  }

  useEffect(() => () => clearTimeout(timer.current), []);

  // The address changed without typing (Back, or Products in the menu): show its search in the box.
  useEffect(() => {
    if (search === sentSearch.current) return;
    sentSearch.current = search;
    clearTimeout(timer.current);
    setSearchText(search);
  }, [search]);

  async function handleDelete(id: string) {
    setDeletingId(id);
    setConfirmDeleteId(null);
    setError(null);
    try {
      const res = await fetch(`/api/products/${id}`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error ?? "Failed to delete product");
        return;
      }
      setReload((n) => n + 1);
    } finally {
      setDeletingId(null);
    }
  }

  const selects: { key: Exclude<keyof Filters, "search">; label: string; all: string; options: Category[] }[] = [
    { key: "categoryId", label: "Category", all: "All categories", options: categories },
    { key: "brandId", label: "Brand", all: "All brands", options: brands },
    { key: "isActive", label: "Status", all: "Active and inactive", options: [{ id: "true", name: "Active" }, { id: "false", name: "Inactive" }] },
    { key: "stock", label: "Stock", all: "Any stock", options: [{ id: "in", name: "In stock" }, { id: "low", name: "Low stock" }, { id: "out", name: "Out of stock" }] },
  ];

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold">Products {(!loading || products.length > 0) && <span className="text-sm font-normal text-[var(--muted)]">({total})</span>}</h2>
        <Link href="/admin/products/new">
          <Button><Plus className="w-4 h-4" /> Add Product</Button>
        </Link>
      </div>

      {error && (
        <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
          {error}
        </p>
      )}

      <div className="grid grid-cols-2 gap-3 sm:flex sm:flex-wrap">
        <input
          type="text"
          aria-label="Search products"
          placeholder="Search name or SKU..."
          value={searchText}
          onChange={(e) => handleSearch(e.target.value)}
          className="h-9 px-3 rounded-lg border border-border bg-white text-sm col-span-2 sm:w-64 focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)]"
        />
        {selects.map(({ key, label, all, options }) => (
          <select
            key={key}
            aria-label={label}
            value={filters[key]}
            onChange={(e) => setFilter({ [key]: e.target.value })}
            className="h-9 min-w-0 px-3 rounded-lg border border-border bg-white text-sm"
          >
            <option value="">{all}</option>
            {options.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
          </select>
        ))}
        {Object.values(filters).some(Boolean) && (
          <button
            type="button"
            onClick={() => setFilter({ search: "", categoryId: "", brandId: "", isActive: "", stock: "" })}
            className="h-9 text-sm text-[var(--color-primary)] hover:underline"
          >
            Clear
          </button>
        )}
      </div>

      <Card>
        {loading && products.length === 0 ? (
          <div className="p-8 text-center text-muted text-sm">Loading products...</div>
        ) : products.length === 0 ? (
          <div className="p-8 text-center text-muted text-sm">No products found.</div>
        ) : (
          <div className={`overflow-x-auto transition-opacity ${loading ? "opacity-50" : ""}`} aria-busy={loading}>
            <table className="card-table w-full text-sm">
              <thead className="bg-[var(--surface)]">
                <tr className="text-left text-xs text-[var(--muted)] border-b border-[var(--border)]">
                  <th className="px-4 py-3 font-medium">Product</th>
                  <th className="px-4 py-3 font-medium">SKU</th>
                  <th className="px-4 py-3 font-medium">Category</th>
                  <th className="px-4 py-3 font-medium">Price</th>
                  <th className="px-4 py-3 font-medium">Stock</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {products.map((p) => (
                  <tr key={p.id} className="hover:bg-[var(--surface)]">
                    <td className="px-4 py-3 font-medium">{p.name}</td>
                    <td data-label="SKU" className="px-4 py-3 font-mono text-xs text-[var(--muted)]">{p.sku ?? "—"}</td>
                    <td data-label="Category" className="px-4 py-3">
                      {p.categoryName ? <Badge variant="default">{p.categoryName}</Badge> : <span className="text-[var(--muted)]">—</span>}
                    </td>
                    <td data-label="Price" className="px-4 py-3 font-medium">{formatPrice(Number(p.price))}</td>
                    <td data-label="Stock" className="px-4 py-3">
                      <span className={p.stock === 0 ? "text-red-600 font-semibold" : p.stock <= (p.lowStockThreshold ?? 5) ? "text-amber-600 font-semibold" : ""}>
                        {p.stock === 0 ? "Out of stock" : p.stock}
                      </span>
                    </td>
                    <td data-label="Status" className="px-4 py-3">
                      <Badge variant={p.isActive ? "success" : "error"}>
                        {p.isActive ? "Active" : "Inactive"}
                      </Badge>
                    </td>
                    <td data-actions className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <Link href={`/admin/products/${p.id}/edit`}>
                          <Button size="sm" variant="outline">
                            <Pencil className="w-3 h-3" /> Edit
                          </Button>
                        </Link>
                        {confirmDeleteId === p.id ? (
                          <div className="flex items-center gap-1.5 text-sm">
                            <span className="text-red-600 font-medium">Delete permanently?</span>
                            <Button
                              size="sm"
                              variant="outline"
                              className="border-red-300 text-red-600 hover:bg-red-50"
                              disabled={deletingId === p.id}
                              onClick={() => handleDelete(p.id)}
                            >
                              {deletingId === p.id ? "..." : "Yes"}
                            </Button>
                            <Button size="sm" variant="outline" onClick={() => setConfirmDeleteId(null)}>No</Button>
                          </div>
                        ) : (
                          <Button
                            size="sm"
                            variant="outline"
                            className="border-red-200 text-red-600 hover:bg-red-50"
                            onClick={() => setConfirmDeleteId(p.id)}
                          >
                            <Trash2 className="w-3 h-3" />
                          </Button>
                        )}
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
              basePath="/admin/products"
              searchParams={filters}
            />
          </div>
        )}
      </Card>
    </div>
  );
}
