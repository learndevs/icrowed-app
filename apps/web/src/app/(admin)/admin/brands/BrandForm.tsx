"use client";

import { useState } from "react";
import { CatalogFormPage } from "@/components/admin/CatalogFormPage";
import { FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";

export interface Brand {
  id: string;
  name: string;
  slug: string;
  logoUrl: string | null;
  description: string | null;
  isActive: boolean;
}

export function BrandForm({ brand }: { brand?: Brand }) {
  const [form, setForm] = useState({
    name: brand?.name ?? "",
    logoUrl: brand?.logoUrl ?? "",
    description: brand?.description ?? "",
    isActive: brand?.isActive ?? true,
  });

  return (
    <CatalogFormPage
      title={brand ? "Edit Brand" : "Add Brand"}
      subtitle={brand?.name ?? "Create a new product brand"}
      submitLabel={brand ? "Save Changes" : "Create Brand"}
      listHref="/admin/brands"
      api="/api/brands"
      id={brand?.id}
      values={{
        name: form.name,
        logoUrl: form.logoUrl || null,
        description: form.description || null,
        isActive: form.isActive,
      }}
      onActiveChange={(isActive) => setForm({ ...form, isActive })}
    >
      <FormField label="Brand Name" htmlFor="name" required>
        <Input
          id="name"
          required
          autoFocus
          placeholder="e.g. Samsung"
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
        />
      </FormField>
      <FormField label="Logo URL" htmlFor="logoUrl" hint="Paste a direct image URL. Leave blank if no logo.">
        <Input
          id="logoUrl"
          placeholder="https://example.com/logo.png"
          value={form.logoUrl}
          onChange={(e) => setForm({ ...form, logoUrl: e.target.value })}
        />
        {form.logoUrl && (
          <div className="mt-3 flex items-center gap-3 p-3 rounded-xl border border-gray-100 bg-gray-50">
            {/* The key gives each new address a fresh image, so one bad address does not hide the next. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              key={form.logoUrl}
              src={form.logoUrl}
              alt=""
              className="h-10 w-auto max-w-24 object-contain"
              onError={(e) => { e.currentTarget.style.display = "none"; }}
            />
            <p className="text-xs text-gray-400">Logo preview</p>
          </div>
        )}
      </FormField>
      <FormField label="Brand description (SEO)" htmlFor="description" hint="Shown on the brand hub page and used in meta description.">
        <Textarea
          id="description"
          placeholder="Buy Anker in Sri Lanka — chargers, power banks, earbuds…"
          value={form.description}
          onChange={(e) => setForm({ ...form, description: e.target.value })}
        />
      </FormField>
    </CatalogFormPage>
  );
}
