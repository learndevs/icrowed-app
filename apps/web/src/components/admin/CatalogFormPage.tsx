"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, ChevronLeft } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Switch } from "@/components/ui/Switch";

interface Props {
  title: string;
  subtitle: string;
  submitLabel: string;
  /** Page to go back to after saving or cancelling. */
  listHref: string;
  /** API address of the collection; `id` is added when editing. */
  api: string;
  id?: string;
  values: { isActive: boolean } & Record<string, unknown>;
  onActiveChange: (isActive: boolean) => void;
  children: React.ReactNode;
}

/** The add and edit page shared by categories and brands; `children` are the fields. */
export function CatalogFormPage({ title, subtitle, submitLabel, listHref, api, id, values, onActiveChange, children }: Props) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(id ? `${api}/${id}` : api, {
        method: id ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? "Could not save. Please try again.");
      router.push(listHref);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save. Please try again.");
      setSaving(false);
    }
  }

  return (
    <div className="max-w-2xl space-y-5">
      <div className="flex items-center gap-3">
        <Link
          href={listHref}
          aria-label="Back to the list"
          className="w-9 h-9 shrink-0 rounded-xl border border-gray-200 flex items-center justify-center text-gray-500 hover:bg-gray-50 hover:text-gray-800 transition-colors"
        >
          <ChevronLeft className="w-4 h-4" />
        </Link>
        <div className="min-w-0">
          <h1 className="text-xl font-bold text-gray-900 leading-none">{title}</h1>
          <p className="text-sm text-gray-400 mt-1 truncate">{subtitle}</p>
        </div>
      </div>

      {error && (
        <div role="alert" className="flex items-start gap-3 px-4 py-3.5 rounded-xl bg-red-50 border border-red-100 text-red-600 text-sm">
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
          {error}
        </div>
      )}

      <Card className="p-4 sm:p-6">
        <form onSubmit={handleSubmit} className="space-y-5">
          {children}
          <Switch
            checked={values.isActive}
            onChange={onActiveChange}
            label="Active"
            description="Visible to customers on the storefront"
          />
          <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-[var(--border)]">
            <Button type="button" variant="outline" onClick={() => router.push(listHref)}>Cancel</Button>
            <Button type="submit" disabled={saving}>{saving ? "Saving…" : submitLabel}</Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
