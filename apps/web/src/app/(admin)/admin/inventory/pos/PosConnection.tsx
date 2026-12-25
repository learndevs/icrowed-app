"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";

type Mode = "website" | "pos";

export function PosConnection({ mode, hasToken }: Readonly<{ mode: Mode; hasToken: boolean }>) {
  const router = useRouter();
  const [token, setToken] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const next: Mode = mode === "pos" ? "website" : "pos";

  async function save(body: { token: string } | { mode: Mode }, done: string) {
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch("/api/admin/pos-sync", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? "Failed to save");
      setMessage({ ok: true, text: done });
      setToken("");
      setConfirming(false);
      router.refresh();
    } catch (err) {
      setMessage({ ok: false, text: err instanceof Error ? err.message : "Failed to save" });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <p className="text-sm">
          Stock managed by: <strong>{mode === "pos" ? "POS" : "Website"}</strong>
        </p>
        {confirming ? (
          <div className="space-y-3 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            <p>
              {next === "pos"
                ? "Stock and web prices of matching SKUs will be replaced by the POS figures, and can't be edited here. Do an opening stock count in the POS first, leaving out items already sold in open web orders."
                : "The last figures stay and you edit stock here again. Before you switch back to the POS, do a new stock count there."}
            </p>
            <div className="flex gap-2">
              <Button
                size="sm"
                disabled={busy}
                onClick={() => save({ mode: next }, next === "pos" ? "The POS manages stock now." : "The website manages stock now.")}
              >
                Yes, switch to {next === "pos" ? "POS" : "website"}
              </Button>
              <Button size="sm" variant="outline" disabled={busy} onClick={() => setConfirming(false)}>
                Cancel
              </Button>
            </div>
          </div>
        ) : (
          <Button size="sm" variant="outline" disabled={next === "pos" && !hasToken} onClick={() => setConfirming(true)}>
            Switch to {next === "pos" ? "POS" : "website"}
          </Button>
        )}
      </div>

      <form
        className="space-y-2"
        onSubmit={(e) => {
          e.preventDefault();
          void save({ token }, "Token saved. Test the connection in the POS.");
        }}
      >
        <label htmlFor="pos-token" className="block text-sm font-medium">
          POS token {hasToken && <span className="font-normal text-[var(--muted)]">(saved; paste a new one to replace it)</span>}
        </label>
        <div className="flex flex-wrap gap-2">
          <div className="min-w-0 flex-1 basis-64">
            <Input
              id="pos-token"
              type="password"
              autoComplete="off"
              placeholder="Paste the token shown in the POS"
              value={token}
              onChange={(e) => setToken(e.target.value)}
            />
          </div>
          <Button type="submit" variant="outline" disabled={busy || !token.trim()}>
            Save token
          </Button>
        </div>
      </form>

      {message && (
        <p role="status" className={`text-sm ${message.ok ? "text-green-700" : "text-red-600"}`}>
          {message.text}
        </p>
      )}
    </div>
  );
}
