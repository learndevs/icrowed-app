"use client";

import { useEffect, useState } from "react";
import { ArrowDown, ArrowUp, Eye, EyeOff, ImagePlus, Loader2, Trash2 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/Card";
import { Switch } from "@/components/ui/Switch";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/utils";

type Photo = { id: string; imageUrl: string; caption: string | null; isActive: boolean; sortOrder: number };

export default function AdminGalleryPage() {
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [enabled, setEnabled] = useState(false);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    const [g, s] = await Promise.all([fetch("/api/gallery"), fetch("/api/admin/settings")]);
    if (g.ok) setPhotos(await g.json());
    if (s.ok) setEnabled(Boolean((await s.json()).galleryEnabled));
    setLoading(false);
  }

  useEffect(() => {
    load().catch(() => setError("Could not load the gallery"));
  }, []);

  async function toggleSection(next: boolean) {
    setEnabled(next);
    const res = await fetch("/api/admin/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ galleryEnabled: next }),
    });
    if (!res.ok) {
      setEnabled(!next);
      setError("Could not save the switch");
    }
  }

  async function upload(files: FileList | null) {
    if (!files?.length) return;
    setError(null);
    const list = Array.from(files);
    for (const [i, file] of list.entries()) {
      setUploading(`Uploading ${i + 1} of ${list.length}…`);
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/gallery", { method: "POST", body: fd });
      if (!res.ok) {
        setError(`${file.name}: ${(await res.json().catch(() => null))?.error ?? "upload failed"}`);
        break;
      }
      const row: Photo = await res.json();
      setPhotos((p) => [...p, row]);
    }
    setUploading(null);
  }

  async function patch(id: string, data: Partial<Photo>) {
    setPhotos((p) => p.map((x) => (x.id === id ? { ...x, ...data } : x)));
    const res = await fetch(`/api/gallery/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    if (!res.ok) setError("Could not save the change");
  }

  /** Swap with the neighbour, then renumber 0..n-1 so gaps left by deletions can't misorder. */
  async function move(index: number, dir: -1 | 1) {
    const j = index + dir;
    if (j < 0 || j >= photos.length) return;
    const next = [...photos];
    [next[index], next[j]] = [next[j], next[index]];
    const changed = next.filter((p, k) => p.sortOrder !== k);
    setPhotos(next.map((p, k) => ({ ...p, sortOrder: k })));
    await Promise.all(
      changed.map((p) =>
        fetch(`/api/gallery/${p.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sortOrder: next.indexOf(p) }),
        }).then((r) => r.ok || setError("Could not save the new order")),
      ),
    );
  }

  async function remove(id: string) {
    if (!confirm("Delete this photo from the gallery?")) return;
    const res = await fetch(`/api/gallery/${id}`, { method: "DELETE" });
    if (res.ok) setPhotos((p) => p.filter((x) => x.id !== id));
    else setError("Could not delete the photo");
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold">Shop Gallery</h2>
        <p className="text-sm text-[var(--muted)] mt-1">
          Photos of your shop, shown as a bento gallery on the home page below &ldquo;Words from customers&rdquo;.
        </p>
      </div>

      <Card>
        <CardContent className="pt-6 space-y-5">
          <Switch
            checked={enabled}
            onChange={toggleSection}
            label="Show the gallery on the home page"
            description="Appears within about a minute. Hidden automatically while there are no visible photos."
          />

          <label
            className={cn(
              "flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-[var(--border)] px-6 py-10 text-center cursor-pointer transition-colors hover:border-[var(--color-primary)] hover:bg-sky-50/40",
              uploading && "pointer-events-none opacity-70",
            )}
          >
            {uploading ? <Loader2 className="h-7 w-7 animate-spin text-[var(--muted)]" /> : <ImagePlus className="h-7 w-7 text-[var(--muted)]" />}
            <span className="text-sm font-medium">{uploading ?? "Click to add shop photos (you can pick several)"}</span>
            <span className="text-xs text-[var(--muted)]">
              JPG, PNG or WebP, up to 5 MB each. Landscape photos at least 1200px wide look best. The first photo gets the big tile.
            </span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              className="sr-only"
              onChange={(e) => {
                upload(e.target.files);
                e.target.value = "";
              }}
            />
          </label>

          {error && <p className="text-sm text-red-600">{error}</p>}
        </CardContent>
      </Card>

      {loading ? (
        <p className="text-sm text-[var(--muted)]">Loading…</p>
      ) : photos.length === 0 ? (
        <p className="text-sm text-[var(--muted)]">No photos yet.</p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {photos.map((p, i) => (
            <Card key={p.id} className={cn("overflow-hidden", !p.isActive && "opacity-60")}>
              <div className="relative aspect-[4/3] bg-gray-100">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.imageUrl} alt={p.caption ?? ""} className="absolute inset-0 h-full w-full object-cover" />
                <span className="absolute left-2 top-2 rounded-full bg-black/70 px-2 py-0.5 text-xs font-semibold text-white">
                  #{i + 1}
                  {i === 0 && " · big tile"}
                </span>
              </div>
              <CardContent className="space-y-3 pt-3">
                <input
                  className="w-full h-9 px-3 rounded-lg border border-[var(--border)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)]"
                  placeholder="Caption (optional), e.g. Our Kandy showroom"
                  defaultValue={p.caption ?? ""}
                  maxLength={120}
                  onBlur={(e) => e.target.value.trim() !== (p.caption ?? "") && patch(p.id, { caption: e.target.value.trim() || null })}
                />
                <div className="flex items-center gap-1.5">
                  <Button size="sm" variant="outline" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Move earlier">
                    <ArrowUp className="h-4 w-4" />
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => move(i, 1)} disabled={i === photos.length - 1} aria-label="Move later">
                    <ArrowDown className="h-4 w-4" />
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => patch(p.id, { isActive: !p.isActive })}>
                    {p.isActive ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
                    <span className="ml-1">{p.isActive ? "Visible" : "Hidden"}</span>
                  </Button>
                  <Button size="sm" variant="ghost" className="ml-auto text-red-600" onClick={() => remove(p.id)} aria-label="Delete photo">
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
