"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { ImagePlus, Loader2, Plus, Pencil, Trash2, X } from "lucide-react";
import { normalizeProductImageUrl } from "@/lib/product-image-url";
import type { HeroSlide } from "@/components/home/HomeHeroCarousel";

type Slide = HeroSlide & { isActive: boolean; sortOrder: number };

type FormState = {
  title: string; tagline: string; priceText: string; chip1: string; chip2: string;
  ctaLabel: string; linkUrl: string; imageUrl: string; bgColor: string; isActive: boolean; sortOrder: string;
  taglineColor: string; titleColor: string; buttonColor: string;
};

const EMPTY: FormState = {
  title: "", tagline: "", priceText: "", chip1: "", chip2: "", ctaLabel: "Shop now",
  linkUrl: "", imageUrl: "", bgColor: "#f5f5f7", isActive: true, sortOrder: "0",
  taglineColor: "", titleColor: "", buttonColor: "",
};

const inputCls =
  "w-full h-10 px-3 rounded-lg border border-[var(--border)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)]";

function toForm(s: Slide): FormState {
  return {
    title: s.title, tagline: s.tagline ?? "", priceText: s.priceText ?? "", chip1: s.chip1 ?? "",
    chip2: s.chip2 ?? "", ctaLabel: s.ctaLabel ?? "", linkUrl: s.linkUrl ?? "", imageUrl: s.imageUrl ?? "",
    bgColor: s.bgColor, isActive: s.isActive, sortOrder: String(s.sortOrder),
    taglineColor: s.taglineColor ?? "", titleColor: s.titleColor ?? "", buttonColor: s.buttonColor ?? "",
  };
}

/** Colour picker where empty means "Auto" (the carousel picks a colour that suits the background). */
function OptionalColor({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div>
      <label className="text-sm font-medium mb-1 block">{label}</label>
      <div className="flex items-center gap-2">
        <input
          type="color"
          aria-label={label}
          className="h-10 w-14 shrink-0 rounded-lg border border-[var(--border)] cursor-pointer"
          value={value || "#000000"}
          onChange={(e) => onChange(e.target.value)}
        />
        <input className={inputCls} placeholder="Auto (default)" value={value} onChange={(e) => onChange(e.target.value)} />
        {value && (
          <Button type="button" variant="outline" size="sm" onClick={() => onChange("")}>Auto</Button>
        )}
      </div>
    </div>
  );
}

function SlideForm({
  form, setForm, onSubmit, onCancel, saving, submitLabel, slideId,
}: {
  form: FormState; setForm: (f: FormState) => void; onSubmit: (e: React.FormEvent) => void;
  onCancel: () => void; saving: boolean; submitLabel: string; slideId?: string;
}) {
  const f = form;
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  async function upload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !slideId) return;
    setUploading(true);
    setUploadError(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch(`/api/hero-slides/${slideId}/image`, { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Upload failed");
      setForm({ ...f, imageUrl: data.imageUrl });
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  const field = (key: keyof FormState, label: string, placeholder = "", required = false) => (
    <div>
      <label className="text-sm font-medium mb-1 block">{label}{required && " *"}</label>
      <input
        required={required}
        className={inputCls}
        placeholder={placeholder}
        value={f[key] as string}
        onChange={(e) => setForm({ ...f, [key]: e.target.value })}
      />
    </div>
  );

  const preview = normalizeProductImageUrl(f.imageUrl);

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {field("title", "Title (model name)", "iPhone 17 Pro", true)}
        {field("tagline", "Tagline", "Now in stock · Official warranty")}
        {field("priceText", "Price text", "From LKR 389,000")}
        {field("ctaLabel", "Button label", "Shop now")}
        {field("chip1", "Spec chip 1", "256GB")}
        {field("chip2", "Spec chip 2", "A19 Pro chip")}
        {field("linkUrl", "Link", "/categories/phones or /products/iphone-17-pro")}
        <div>
          <label className="text-sm font-medium mb-1 block">Background colour</label>
          <div className="flex items-center gap-2">
            <input
              type="color"
              className="h-10 w-14 rounded-lg border border-[var(--border)] cursor-pointer"
              value={f.bgColor}
              onChange={(e) => setForm({ ...f, bgColor: e.target.value })}
            />
            <input className={inputCls} value={f.bgColor} onChange={(e) => setForm({ ...f, bgColor: e.target.value })} />
          </div>
          <p className="mt-1 text-xs text-[var(--muted)]">Dark colours switch the text to white automatically.</p>
        </div>

        <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-3 gap-4">
          <OptionalColor label="Tagline colour" value={f.taglineColor} onChange={(v) => setForm({ ...f, taglineColor: v })} />
          <OptionalColor label="Title colour" value={f.titleColor} onChange={(v) => setForm({ ...f, titleColor: v })} />
          <OptionalColor label="Button colour" value={f.buttonColor} onChange={(v) => setForm({ ...f, buttonColor: v })} />
          <p className="sm:col-span-3 -mt-2 text-xs text-[var(--muted)]">
            Leave on Auto to keep the default colours. Button text turns white or dark to match the button.
          </p>
        </div>

        <div className="sm:col-span-2">
          <label className="text-sm font-medium mb-1 block">Image</label>
          <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3 space-y-3">
            <div
              className="relative aspect-[4/3] max-w-xs overflow-hidden rounded-lg border border-[var(--border)] flex items-center justify-center"
              style={{ backgroundColor: f.bgColor }}
            >
              {preview ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={preview} alt="Slide preview" className="h-full w-full object-cover" />
              ) : (
                <ImagePlus className="h-8 w-8 opacity-40" />
              )}
            </div>
            <p className="text-xs text-[var(--muted)]">Best: landscape 4:3, at least 1200×900px, under 5MB.</p>
            {slideId ? (
              <div className="flex flex-wrap gap-2">
                <Button type="button" variant="outline" size="sm" disabled={uploading} onClick={() => fileRef.current?.click()}>
                  {uploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ImagePlus className="w-3.5 h-3.5" />}
                  {uploading ? "Uploading..." : "Upload image"}
                </Button>
                {f.imageUrl && (
                  <Button type="button" variant="outline" size="sm" onClick={() => setForm({ ...f, imageUrl: "" })}>
                    Remove
                  </Button>
                )}
              </div>
            ) : (
              <p className="text-xs text-[var(--muted)]">Save the slide first, then edit it to upload an image file.</p>
            )}
            <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={upload} />
            <input
              className={inputCls}
              placeholder="Or paste an image URL: /home/hero/phone.png or https://…"
              value={f.imageUrl}
              onChange={(e) => setForm({ ...f, imageUrl: e.target.value })}
            />
            {uploadError && <p className="text-xs text-red-600">{uploadError}</p>}
          </div>
        </div>

        <div>
          <label className="text-sm font-medium mb-1 block">Sort order</label>
          <input type="number" className={inputCls} value={f.sortOrder} onChange={(e) => setForm({ ...f, sortOrder: e.target.value })} />
        </div>
        <label className="flex items-center gap-2 text-sm cursor-pointer self-end h-10">
          <input type="checkbox" checked={f.isActive} onChange={(e) => setForm({ ...f, isActive: e.target.checked })} />
          Show on home page
        </label>
      </div>
      <div className="flex justify-end gap-3">
        <Button type="button" variant="outline" onClick={onCancel}>Cancel</Button>
        <Button type="submit" disabled={saving}>{saving ? "Saving..." : submitLabel}</Button>
      </div>
    </form>
  );
}

/** Colour of the full-width band behind the carousel (store setting, not per slide). */
function BandColorCard() {
  const [color, setColor] = useState("#ffffff");
  const [msg, setMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch("/api/admin/settings")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d?.heroBgColor && setColor(d.heroBgColor))
      .catch(() => {});
  }, []);

  async function save() {
    setSaving(true);
    setMsg(null);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ heroBgColor: color }),
      });
      if (!res.ok) throw new Error((await res.json()).error ?? "Failed");
      setMsg("Saved. Live within a minute.");
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Failed");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <div className="p-4 flex flex-wrap items-center gap-3">
        <div className="mr-auto">
          <p className="font-semibold text-sm">Carousel background</p>
          <p className="text-xs text-[var(--muted)]">The area around the carousel on the home page. Default is white.</p>
        </div>
        <input
          type="color"
          aria-label="Carousel background colour"
          className="h-10 w-14 rounded-lg border border-[var(--border)] cursor-pointer"
          value={color}
          onChange={(e) => setColor(e.target.value)}
        />
        <input className={`${inputCls} !w-28`} value={color} onChange={(e) => setColor(e.target.value)} />
        <Button variant="outline" size="sm" onClick={() => setColor("#ffffff")}>White</Button>
        <Button size="sm" onClick={save} disabled={saving}>{saving ? "Saving..." : "Save"}</Button>
        {msg && <span className="w-full text-xs text-[var(--muted)]">{msg}</span>}
      </div>
    </Card>
  );
}

export default function AdminHeroSlidesPage() {
  const [slides, setSlides] = useState<Slide[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [addForm, setAddForm] = useState<FormState>(EMPTY);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<FormState>(EMPTY);
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    try {
      const res = await fetch("/api/hero-slides");
      if (!res.ok) throw new Error();
      setSlides(await res.json());
    } catch {
      setError("Failed to load slides");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  async function save(url: string, method: "POST" | "PUT", form: FormState, done: () => void) {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, sortOrder: Number(form.sortOrder) }),
      });
      if (!res.ok) throw new Error((await res.json()).error ?? "Failed to save");
      done();
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save");
    } finally {
      setSaving(false);
    }
  }

  async function remove(id: string) {
    setConfirmDeleteId(null);
    setError(null);
    const res = await fetch(`/api/hero-slides/${id}`, { method: "DELETE" });
    if (!res.ok) setError("Failed to delete");
    await load();
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold">Home Carousel</h2>
          <p className="text-sm text-[var(--muted)]">Slides at the top of the home page. Changes go live within a minute.</p>
        </div>
        <Button className="shrink-0" onClick={() => { setShowAdd(!showAdd); setError(null); }}>
          <Plus className="w-4 h-4" /> Add slide
        </Button>
      </div>

      {error && (
        <div className="flex items-center justify-between px-4 py-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">
          {error}
          <button onClick={() => setError(null)} aria-label="Dismiss"><X className="w-4 h-4" /></button>
        </div>
      )}

      <BandColorCard />

      {showAdd && (
        <Card>
          <div className="p-4 space-y-4">
            <h3 className="font-semibold">New slide</h3>
            <SlideForm
              form={addForm}
              setForm={setAddForm}
              saving={saving}
              submitLabel="Save slide"
              onCancel={() => setShowAdd(false)}
              onSubmit={(e) => { e.preventDefault(); save("/api/hero-slides", "POST", addForm, () => { setAddForm(EMPTY); setShowAdd(false); }); }}
            />
          </div>
        </Card>
      )}

      <Card>
        {loading ? (
          <div className="p-8 text-center text-[var(--muted)] text-sm">Loading slides...</div>
        ) : slides.length === 0 ? (
          <div className="p-8 text-center text-[var(--muted)] text-sm">No slides yet. The carousel is hidden until you add one.</div>
        ) : (
          <div className="divide-y divide-[var(--border)]">
            {slides.map((s) =>
              editingId === s.id ? (
                <div key={s.id} className="p-4 bg-[var(--surface)]">
                  <h3 className="font-semibold mb-4">Edit: {s.title}</h3>
                  <SlideForm
                    form={editForm}
                    setForm={setEditForm}
                    saving={saving}
                    submitLabel="Update slide"
                    slideId={s.id}
                    onCancel={() => setEditingId(null)}
                    onSubmit={(e) => { e.preventDefault(); save(`/api/hero-slides/${s.id}`, "PUT", editForm, () => setEditingId(null)); }}
                  />
                </div>
              ) : (
                <div key={s.id} className="px-4 py-3 flex flex-wrap items-center justify-between gap-3 hover:bg-[var(--surface)]">
                  <div className="flex items-center gap-4 min-w-0">
                    <div className="w-20 h-14 rounded-lg overflow-hidden shrink-0 border border-[var(--border)]" style={{ backgroundColor: s.bgColor }}>
                      {s.imageUrl && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={normalizeProductImageUrl(s.imageUrl)} alt={s.title} className="w-full h-full object-cover" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="font-medium text-sm">{s.title}</p>
                      <p className="text-xs text-[var(--muted)] truncate max-w-xs">{[s.tagline, s.priceText].filter(Boolean).join(" · ")}</p>
                      <div className="flex gap-1.5 mt-1.5">
                        <Badge variant={s.isActive ? "success" : "error"}>{s.isActive ? "Visible" : "Hidden"}</Badge>
                        <Badge variant="default">Order {s.sortOrder}</Badge>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Button size="sm" variant="outline" onClick={() => { setEditingId(s.id); setEditForm(toForm(s)); setError(null); }}>
                      <Pencil className="w-3 h-3" /> Edit
                    </Button>
                    {confirmDeleteId === s.id ? (
                      <div className="flex items-center gap-1.5 text-sm">
                        <span className="text-red-600 font-medium">Delete?</span>
                        <Button size="sm" variant="outline" className="border-red-300 text-red-600 hover:bg-red-50" onClick={() => remove(s.id)}>Yes</Button>
                        <Button size="sm" variant="outline" onClick={() => setConfirmDeleteId(null)} aria-label="Cancel delete"><X className="w-3 h-3" /></Button>
                      </div>
                    ) : (
                      <Button size="sm" variant="outline" className="border-red-200 text-red-600 hover:bg-red-50" onClick={() => setConfirmDeleteId(s.id)} aria-label={`Delete ${s.title}`}>
                        <Trash2 className="w-3 h-3" />
                      </Button>
                    )}
                  </div>
                </div>
              ),
            )}
          </div>
        )}
      </Card>
    </div>
  );
}
