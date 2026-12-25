"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import type { Category } from "./CategoryForm";

export default function AdminCategoriesPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  async function load() {
    try {
      const res = await fetch("/api/categories?all=true");
      if (!res.ok) throw new Error();
      setCategories(await res.json());
    } catch {
      setError("Could not load the categories. Refresh the page to try again.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  async function handleDelete(id: string) {
    setDeletingId(id);
    setError(null);
    try {
      const res = await fetch(`/api/categories/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error);
      await load();
    } catch (err) {
      setError((err instanceof Error && err.message) || "Failed to delete category");
    } finally {
      setConfirmDeleteId(null);
      setDeletingId(null);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold">Categories {!loading && <span className="text-sm font-normal text-[var(--muted)]">({categories.length})</span>}</h2>
        <Link href="/admin/categories/new">
          <Button><Plus className="w-4 h-4" /> Add Category</Button>
        </Link>
      </div>

      {error && (
        <p role="alert" className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
          {error}
        </p>
      )}

      <Card>
        {loading ? (
          <div className="p-8 text-center text-muted text-sm">Loading categories...</div>
        ) : categories.length === 0 ? (
          <div className="p-8 text-center text-muted text-sm">No categories found.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="card-table w-full text-sm">
              <thead className="bg-[var(--surface)]">
                <tr className="text-left text-xs text-[var(--muted)] border-b border-[var(--border)]">
                  <th className="px-4 py-3 font-medium">Name</th>
                  <th className="px-4 py-3 font-medium">Slug</th>
                  <th className="px-4 py-3 font-medium">Order</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {categories.map((row) => (
                  <tr key={row.id} className="hover:bg-[var(--surface)]">
                    <td className="px-4 py-3 font-medium">
                      {row.name}
                      {row.description && (
                        <p className="text-xs font-normal text-[var(--muted)] mt-0.5 truncate max-w-xs">{row.description}</p>
                      )}
                    </td>
                    <td data-label="Slug" className="px-4 py-3 font-mono text-xs text-[var(--muted)]">{row.slug}</td>
                    <td data-label="Order" className="px-4 py-3">{row.sortOrder}</td>
                    <td data-label="Status" className="px-4 py-3">
                      <Badge variant={row.isActive ? "success" : "error"}>
                        {row.isActive ? "Active" : "Inactive"}
                      </Badge>
                    </td>
                    <td data-actions className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <Link href={`/admin/categories/${row.id}/edit`}>
                          <Button size="sm" variant="outline">
                            <Pencil className="w-3 h-3" /> Edit
                          </Button>
                        </Link>
                        {confirmDeleteId === row.id ? (
                          <div className="flex items-center gap-1.5 text-sm">
                            <span className="text-red-600 font-medium">Delete permanently?</span>
                            <Button
                              size="sm"
                              variant="outline"
                              className="border-red-300 text-red-600 hover:bg-red-50"
                              disabled={deletingId === row.id}
                              onClick={() => handleDelete(row.id)}
                            >
                              {deletingId === row.id ? "..." : "Yes"}
                            </Button>
                            <Button size="sm" variant="outline" onClick={() => setConfirmDeleteId(null)}>No</Button>
                          </div>
                        ) : (
                          <Button
                            size="sm"
                            variant="outline"
                            aria-label={`Delete ${row.name}`}
                            className="border-red-200 text-red-600 hover:bg-red-50"
                            onClick={() => setConfirmDeleteId(row.id)}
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
      </Card>
    </div>
  );
}
