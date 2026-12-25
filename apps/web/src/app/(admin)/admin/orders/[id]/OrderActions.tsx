"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Settings } from "lucide-react";

interface Props {
  orderId: string;
  currentStatus: string;
  currentTracking: string;
  currentCourier: string;
  currentAdminNote: string;
  /** The items are already back in stock. */
  stockReturned: boolean;
  statuses: readonly string[];
  couriers: string[];
}

export function OrderActions({
  orderId,
  currentStatus,
  currentTracking,
  currentCourier,
  currentAdminNote,
  stockReturned,
  statuses,
  couriers,
}: Props) {
  const router = useRouter();
  const [status, setStatus] = useState(currentStatus);
  const [tracking, setTracking] = useState(currentTracking);
  const [courier, setCourier] = useState(currentCourier);
  const [adminNote, setAdminNote] = useState(currentAdminNote);
  // Not sent yet = the items are still in the shop.
  const [returnStock, setReturnStock] = useState(["pending", "confirmed", "processing"].includes(currentStatus));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const ending = status !== currentStatus && (status === "cancelled" || status === "refunded") && !stockReturned;

  async function handleSave() {
    setSaving(true);
    setError(null);
    setSaved(false);
    try {
      const res = await fetch(`/api/orders/${orderId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, trackingNumber: tracking, courierName: courier, adminNote, ...(ending ? { returnStock } : {}) }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error ?? "Failed to update");
      }
      setSaved(true);
      router.refresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to update");
    } finally {
      setSaving(false);
    }
  }

  const dirty =
    status !== currentStatus ||
    tracking !== currentTracking ||
    courier !== currentCourier ||
    adminNote !== currentAdminNote;

  return (
    <Card>
      <CardContent className="space-y-4">
        <div className="flex items-center gap-2">
          <Settings className="w-4 h-4 text-muted" />
          <h3 className="font-semibold">Update Order</h3>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium mb-1">Status</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-border bg-white text-sm focus:outline-none focus:ring-2 focus:ring-primary"
            >
              {statuses.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>

          {ending && (
            <label className="sm:col-span-2 flex items-start gap-2 text-sm">
              <input
                type="checkbox"
                className="mt-0.5"
                checked={returnStock}
                onChange={(e) => setReturnStock(e.target.checked)}
              />
              <span>
                Put the items back in stock
                <span className="block text-xs text-[var(--muted)]">Untick if they are damaged or not back in the shop.</span>
              </span>
            </label>
          )}

          <div>
            <label className="block text-sm font-medium mb-1">Courier</label>
            <select
              value={courier}
              onChange={(e) => setCourier(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-[var(--border)] bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)]"
            >
              <option value="">— None —</option>
              {couriers.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2">
            <label className="block text-sm font-medium mb-1">Tracking Number</label>
            <input
              type="text"
              value={tracking}
              onChange={(e) => setTracking(e.target.value)}
              placeholder="e.g. DOMEX-2603291234"
              className="w-full h-10 px-3 rounded-lg border border-[var(--border)] bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)]"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-sm font-medium mb-1">Admin Note</label>
            <textarea
              rows={2}
              value={adminNote}
              onChange={(e) => setAdminNote(e.target.value)}
              placeholder="Internal note (not visible to customer)"
              className="w-full px-3 py-2 rounded-lg border border-[var(--border)] bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)] resize-none"
            />
          </div>
        </div>

        {error && (
          <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
            {error}
          </p>
        )}
        {saved && (
          <p className="text-sm text-green-600 bg-green-50 border border-green-200 rounded-lg px-3 py-2">
            Order updated successfully.
          </p>
        )}

        <Button onClick={handleSave} disabled={saving || !dirty} className="w-full sm:w-auto">
          {saving ? "Saving…" : "Save Changes"}
        </Button>
      </CardContent>
    </Card>
  );
}
