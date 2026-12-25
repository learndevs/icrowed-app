"use client";

import { useState } from "react";
import { CatalogFormPage } from "@/components/admin/CatalogFormPage";
import { FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  highlight: string | null;
  imageUrl: string | null;
  isActive: boolean;
  sortOrder: number | null;
}

export function CategoryForm({ category }: { category?: Category }) {
  const [form, setForm] = useState({
    name: category?.name ?? "",
    description: category?.description ?? "",
    highlight: category?.highlight ?? "",
    imageUrl: category?.imageUrl ?? "",
    sortOrder: String(category?.sortOrder ?? 0),
    isActive: category?.isActive ?? true,
  });

  return (
    <CatalogFormPage
      title={category ? "Edit Category" : "Add Category"}
      subtitle={category?.name ?? "Create a new product category"}
      submitLabel={category ? "Save Changes" : "Create Category"}
      listHref="/admin/categories"
      api="/api/categories"
      id={category?.id}
      values={{
        name: form.name,
        description: form.description || null,
        highlight: form.highlight.trim() || null,
        imageUrl: form.imageUrl.trim() || null,
        sortOrder: Number(form.sortOrder),
        isActive: form.isActive,
      }}
      onActiveChange={(isActive) => setForm({ ...form, isActive })}
    >
      <FormField label="Category Name" htmlFor="name" required>
        <Input
          id="name"
          required
          autoFocus
          placeholder="e.g. Smartphones"
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
        />
      </FormField>
      <FormField label="Description" htmlFor="description">
        <Textarea
          id="description"
          rows={3}
          placeholder="Brief description of this category…"
          value={form.description}
          onChange={(e) => setForm({ ...form, description: e.target.value })}
        />
      </FormField>
      <FormField label="Storefront highlight" htmlFor="highlight" hint="Short line under the category title on the home page.">
        <Input
          id="highlight"
          placeholder='e.g. "200+ items"'
          value={form.highlight}
          onChange={(e) => setForm({ ...form, highlight: e.target.value })}
        />
      </FormField>
      <FormField
        label="Category image URL"
        htmlFor="imageUrl"
        hint="Use a path under public/ (e.g. /home/categories/earbuds.png) or a hosted image URL."
      >
        <Input
          id="imageUrl"
          placeholder="/home/categories/smartphones.png"
          value={form.imageUrl}
          onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
        />
      </FormField>
      <FormField label="Sort Order" htmlFor="sortOrder" hint="Lower numbers appear first in navigation.">
        <Input
          id="sortOrder"
          type="number"
          placeholder="0"
          value={form.sortOrder}
          onChange={(e) => setForm({ ...form, sortOrder: e.target.value })}
        />
      </FormField>
    </CatalogFormPage>
  );
}
