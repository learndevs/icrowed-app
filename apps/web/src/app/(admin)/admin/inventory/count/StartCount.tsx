"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";

export function StartCount({ locations }: Readonly<{ locations: { code: string; name: string }[] }>) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function start(location: string) {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/admin/store-counts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ location }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Could not start the count");
      router.push(`/admin/inventory/count/${data.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not start the count");
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3">
      <p className="text-sm">Which store are you counting? If a count is already open there, you join it.</p>
      <div className="flex flex-wrap gap-2">
        {locations.map((l) => (
          <Button key={l.code} variant="outline" disabled={busy} onClick={() => start(l.code)}>
            {l.name}
          </Button>
        ))}
      </div>
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
    </div>
  );
}
