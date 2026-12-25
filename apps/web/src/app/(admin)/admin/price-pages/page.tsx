"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ExternalLink, ImagePlus, Loader2, Plus, Trash2, X } from "lucide-react";
import { Card, CardContent } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import { Select } from "@/components/ui/Select";
import { Switch } from "@/components/ui/Switch";
import { cn } from "@/lib/utils";
import { pricePagePath } from "@/lib/price-pages";

type Faq = { question: string; answer: string };
type Section = { heading: string; body: string };
type RelLink = { label: string; href: string };
type Page = {
  id?: string;
  slug: string;
  title: string;
  metaDescription: string | null;
  intro: string | null;
  categorySlug: string | null;
  brandSlug: string | null;
  nameContains: string | null;
  faqs: Faq[];
  sections: Section[];
  relatedLinks: RelLink[];
  isPublished: boolean;
  sortOrder: number;
  imageUrl: string | null;
  showOnHome: boolean;
};
type Option = { slug: string; name: string };

const EMPTY: Page = {
  slug: "",
  title: "",
  metaDescription: "",
  intro: "",
  categorySlug: null,
  brandSlug: null,
  nameContains: "",
  faqs: [],
  sections: [],
  relatedLinks: [],
  isPublished: true,
  sortOrder: 0,
  imageUrl: null,
  showOnHome: false,
};

export default function AdminPricePagesPage() {
  const [pages, setPages] = useState<Page[]>([]);
  const [categories, setCategories] = useState<Option[]>([]);
  const [brands, setBrands] = useState<Option[]>([]);
  const [draft, setDraft] = useState<Page | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [homeEnabled, setHomeEnabled] = useState(false);
  const [uploading, setUploading] = useState(false);

  async function load() {
    const [p, c, b, s] = await Promise.all([
      fetch("/api/price-pages"),
      fetch("/api/categories?all=true"),
      fetch("/api/brands?all=true"),
      fetch("/api/admin/settings"),
    ]);
    if (s.ok) setHomeEnabled(Boolean((await s.json()).priceGuidesHomeEnabled));
    if (p.ok) setPages(await p.json());
    if (c.ok) setCategories(await c.json());
    if (b.ok) setBrands(await b.json());
    setLoading(false);
  }

  useEffect(() => {
    load().catch(() => setError("Could not load price pages"));
  }, []);

  const set = <K extends keyof Page>(key: K, value: Page[K]) => setDraft((d) => (d ? { ...d, [key]: value } : d));

  async function toggleHome(next: boolean) {
    setHomeEnabled(next);
    const res = await fetch("/api/admin/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ priceGuidesHomeEnabled: next }),
    });
    if (!res.ok) {
      setHomeEnabled(!next);
      setError("Could not save the home page switch");
    }
  }

  async function upload(file: File) {
    setUploading(true);
    setError(null);
    const form = new FormData();
    form.append("file", file);
    const res = await fetch("/api/price-pages/upload", { method: "POST", body: form });
    const json = await res.json().catch(() => ({}));
    setUploading(false);
    if (!res.ok) return setError(json.error ?? "Upload failed");
    set("imageUrl", json.url);
    setNotice("Image uploaded. Click Save page to keep it.");
  }

  async function save() {
    if (!draft) return;
    setSaving(true);
    setError(null);
    const res = await fetch(draft.id ? `/api/price-pages/${draft.id}` : "/api/price-pages", {
      method: draft.id ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(draft),
    });
    const json = await res.json().catch(() => ({}));
    setSaving(false);
    if (!res.ok) return setError(json.error ?? "Could not save");
    setDraft(json);
    setNotice("Saved. The live page updates within a minute.");
    load();
  }

  async function remove() {
    if (!draft?.id || !confirm(`Delete "${draft.title}"? Its URL will stop working.`)) return;
    const res = await fetch(`/api/price-pages/${draft.id}`, { method: "DELETE" });
    if (!res.ok) return setError("Could not delete");
    setDraft(null);
    load();
  }

  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <Loader2 className="h-6 w-6 animate-spin text-[var(--muted-foreground)]" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Price Pages</h1>
          <p className="text-sm text-[var(--muted-foreground)]">
            &ldquo;Price in Sri Lanka&rdquo; SEO pages. Prices, stock and the product list come live from the catalogue.
          </p>
        </div>
        <div className="flex gap-2">
          <Link href="/prices" target="_blank" className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--border)] px-3 text-sm hover:bg-[var(--surface)]">
            Hub page <ExternalLink className="h-3.5 w-3.5" />
          </Link>
          <Button size="sm" onClick={() => { setDraft({ ...EMPTY }); setError(null); setNotice(null); }}>
            <Plus className="mr-1 h-4 w-4" /> New page
          </Button>
        </div>
      </div>

      <Card>
        <CardContent className="p-4">
          <Switch
            checked={homeEnabled}
            onChange={toggleHome}
            label="Show “Price guides” on the home page"
            description="A bento section with the pages ticked “Show on home” (up to 6). Pages with no matching products are skipped."
          />
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
        {/* Phones show either the list or the page being edited. */}
        <Card className={cn(draft && "hidden lg:block")}>
          <CardContent className="p-2">
            {pages.length === 0 && <p className="p-4 text-sm text-[var(--muted-foreground)]">No pages yet.</p>}
            <ul>
              {pages.map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    onClick={() => { setDraft(p); setError(null); setNotice(null); }}
                    className={cn(
                      "flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm hover:bg-[var(--surface)]",
                      draft?.id === p.id && "bg-[var(--surface)] font-semibold",
                    )}
                  >
                    <span className="min-w-0 truncate">{p.title}</span>
                    {p.showOnHome && p.isPublished && <span className="shrink-0 rounded bg-sky-50 px-1.5 text-[10px] uppercase text-sky-700">Home</span>}
                    {!p.isPublished && <span className="shrink-0 rounded bg-zinc-100 px-1.5 text-[10px] uppercase text-zinc-500">Draft</span>}
                  </button>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>

        {draft ? (
          <Card>
            <CardContent className="space-y-5 p-4 sm:p-5">
              <button type="button" onClick={() => setDraft(null)} className="lg:hidden text-sm text-[var(--color-primary)]">
                ← All price pages
              </button>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-lg font-semibold">{draft.id ? "Edit page" : "New page"}</h2>
                {draft.id && (
                  <Link href={pricePagePath(draft.slug)} target="_blank" className="inline-flex items-center gap-1 text-sm text-sky-600 hover:underline">
                    View page <ExternalLink className="h-3.5 w-3.5" />
                  </Link>
                )}
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Title (H1)">
                  <Input value={draft.title} onChange={(e) => set("title", e.target.value)} placeholder="DJI Drone Price in Sri Lanka" />
                </Field>
                <Field label="URL slug" hint={`URL: ${draft.slug ? pricePagePath(draft.slug) : "/prices/…"}`}>
                  <Input value={draft.slug} onChange={(e) => set("slug", e.target.value.toLowerCase())} placeholder="dji-drone-price-sri-lanka" />
                </Field>
              </div>

              <Field label="Meta description" hint="Shown in Google results. ~155 characters.">
                <Textarea rows={2} value={draft.metaDescription ?? ""} onChange={(e) => set("metaDescription", e.target.value)} />
              </Field>
              <Field label="Intro" hint="Placeholders: {min} {max} {count} {month}">
                <Textarea rows={3} value={draft.intro ?? ""} onChange={(e) => set("intro", e.target.value)} />
              </Field>

              <div className="rounded-xl border border-[var(--border)] p-4">
                <p className="mb-3 text-sm font-semibold">Which products show</p>
                <div className="grid gap-4 sm:grid-cols-3">
                  <Field label="Category">
                    <Select value={draft.categorySlug ?? ""} onChange={(e) => set("categorySlug", e.target.value || null)}>
                      <option value="">Any category</option>
                      {categories.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
                    </Select>
                  </Field>
                  <Field label="Brand">
                    <Select value={draft.brandSlug ?? ""} onChange={(e) => set("brandSlug", e.target.value || null)}>
                      <option value="">Any brand</option>
                      {brands.map((b) => <option key={b.slug} value={b.slug}>{b.name}</option>)}
                    </Select>
                  </Field>
                  <Field label="Name contains">
                    <Input value={draft.nameContains ?? ""} onChange={(e) => set("nameContains", e.target.value)} placeholder='e.g. "pocket 3"' />
                  </Field>
                </div>
              </div>

              <Repeater
                title="FAQs"
                items={draft.faqs}
                blank={{ question: "", answer: "" }}
                onChange={(v) => set("faqs", v)}
                render={(item, update) => (
                  <>
                    <Input value={item.question} onChange={(e) => update({ ...item, question: e.target.value })} placeholder="Question" />
                    <Textarea rows={2} value={item.answer} onChange={(e) => update({ ...item, answer: e.target.value })} placeholder="Answer ({min}, {max}, {count}, {month} work here)" />
                  </>
                )}
              />
              <Repeater
                title="Extra sections"
                items={draft.sections}
                blank={{ heading: "", body: "" }}
                onChange={(v) => set("sections", v)}
                render={(item, update) => (
                  <>
                    <Input value={item.heading} onChange={(e) => update({ ...item, heading: e.target.value })} placeholder="Heading" />
                    <Textarea rows={3} value={item.body} onChange={(e) => update({ ...item, body: e.target.value })} placeholder="Text" />
                  </>
                )}
              />
              <Repeater
                title="Related links"
                items={draft.relatedLinks}
                blank={{ label: "", href: "" }}
                onChange={(v) => set("relatedLinks", v)}
                render={(item, update) => (
                  <div className="grid gap-2 sm:grid-cols-2">
                    <Input value={item.label} onChange={(e) => update({ ...item, label: e.target.value })} placeholder="Label" />
                    <Input value={item.href} onChange={(e) => update({ ...item, href: e.target.value })} placeholder="/prices/…" />
                  </div>
                )}
              />

              <div className="rounded-xl border border-[var(--border)] p-4">
                <p className="mb-3 text-sm font-semibold">Home page card</p>
                <div className="flex flex-wrap items-start gap-4">
                  <div className="relative h-28 w-40 shrink-0 overflow-hidden rounded-xl bg-gradient-to-br from-sky-100 to-indigo-100">
                    {draft.imageUrl ? (
                      <Image src={draft.imageUrl} alt="" fill sizes="160px" unoptimized className="object-cover" />
                    ) : (
                      <span className="absolute inset-0 grid place-items-center px-3 text-center text-[11px] text-zinc-500">
                        No image: uses a product photo
                      </span>
                    )}
                  </div>
                  <div className="space-y-2">
                    <Switch checked={draft.showOnHome} onChange={(v) => set("showOnHome", v)} label="Show on home" />
                    <div className="flex flex-wrap gap-2">
                      <label className="relative inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border)] px-3 text-sm hover:bg-[var(--surface)]">
                        {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />}
                        {draft.imageUrl ? "Replace image" : "Upload image"}
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          className="sr-only"
                          disabled={uploading}
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            e.target.value = "";
                            if (f) upload(f);
                          }}
                        />
                      </label>
                      {draft.imageUrl && (
                        <Button variant="ghost" size="sm" onClick={() => set("imageUrl", null)}>Remove image</Button>
                      )}
                    </div>
                    <p className="text-xs text-[var(--muted-foreground)]">Landscape works best, e.g. 1200×900. The first home card is shown large.</p>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-6">
                <Switch checked={draft.isPublished} onChange={(v) => set("isPublished", v)} label="Published" />
                <label className="flex items-center gap-2 text-sm">
                  Sort order
                  <Input type="number" className="w-24" value={draft.sortOrder} onChange={(e) => set("sortOrder", Number(e.target.value) || 0)} />
                </label>
              </div>

              {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
              {notice && !error && <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{notice}</p>}

              <div className="flex justify-between gap-3 border-t border-[var(--border)] pt-4">
                {draft.id ? (
                  <Button variant="destructive" size="sm" onClick={remove}>
                    <Trash2 className="mr-1 h-4 w-4" /> Delete
                  </Button>
                ) : <span />}
                <Button onClick={save} disabled={saving}>
                  {saving && <Loader2 className="mr-1 h-4 w-4 animate-spin" />} Save page
                </Button>
              </div>
            </CardContent>
          </Card>
        ) : (
          <Card className="hidden lg:block">
            <CardContent className="p-10 text-center text-sm text-[var(--muted-foreground)]">
              Pick a page on the left, or create a new one.
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-sm font-medium">{label}</span>
      {children}
      {hint && <span className="block text-xs text-[var(--muted-foreground)]">{hint}</span>}
    </label>
  );
}

function Repeater<T>({
  title,
  items,
  blank,
  onChange,
  render,
}: {
  title: string;
  items: T[];
  blank: T;
  onChange: (items: T[]) => void;
  render: (item: T, update: (next: T) => void) => React.ReactNode;
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <p className="text-sm font-semibold">{title}</p>
        <Button variant="outline" size="sm" onClick={() => onChange([...items, blank])}>
          <Plus className="mr-1 h-3.5 w-3.5" /> Add
        </Button>
      </div>
      {items.map((item, i) => (
        <div key={i} className="relative space-y-2 rounded-xl border border-[var(--border)] p-3 pr-10">
          {render(item, (next) => onChange(items.map((x, j) => (j === i ? next : x))))}
          <button
            type="button"
            aria-label={`Remove ${title} item ${i + 1}`}
            onClick={() => onChange(items.filter((_, j) => j !== i))}
            className="absolute right-2 top-2 rounded-md p-1 text-zinc-400 hover:bg-red-50 hover:text-red-600"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ))}
    </div>
  );
}
