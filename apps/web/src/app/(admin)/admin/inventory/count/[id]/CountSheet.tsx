"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";

type Line = { code: string; name: string; unit: string; quantity: number };
type Scan = { id: string; code: string; quantity: number; set?: boolean };

const RETRY_MS = 3000;
const REFRESH_MS = 10_000;
const JSON_HEADERS = { "Content-Type": "application/json" };

/** crypto.randomUUID needs HTTPS; a phone testing over http://192.168… does not have it. */
function uuid() {
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6]! & 0x0f) | 0x40;
  b[8] = (b[8]! & 0x3f) | 0x80;
  const h = Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

export function CountSheet({ id, initial, tracked }: Readonly<{ id: number; initial: Line[]; tracked: number }>) {
  const router = useRouter();
  const url = `/api/admin/store-counts/${id}`;
  const [lines, setLines] = useState(initial);
  const [queue, setQueue] = useState<Scan[]>([]);
  const [offline, setOffline] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [code, setCode] = useState("");
  const [times, setTimes] = useState("1");
  const [full, setFull] = useState(false);
  const [asking, setAsking] = useState<"submit" | "discard" | null>(null);
  const [busy, setBusy] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  const audio = useRef<AudioContext | null>(null);
  const waiting = useRef<Scan[]>([]);
  const sending = useRef(false);

  // Staff watch the shelf, not the screen: a wrong code must be heard.
  const beep = useCallback(() => {
    try {
      const ctx = (audio.current ??= new AudioContext());
      const tone = ctx.createOscillator();
      tone.frequency.value = 220;
      tone.connect(ctx.destination);
      tone.start();
      tone.stop(ctx.currentTime + 0.3);
    } catch {
      /* no sound on this device; the message still shows */
    }
  }, []);

  const pump = useCallback(async () => {
    if (sending.current) return;
    sending.current = true;
    try {
      while (waiting.current[0]) {
        const scan = waiting.current[0];
        const res = await fetch(url, { method: "POST", headers: JSON_HEADERS, body: JSON.stringify(scan) });
        const data = await res.json().catch(() => ({}));
        // Signed out or server trouble: keep the scan and try again. Its id stops it counting twice.
        if (res.status === 401 || res.status >= 500) throw new Error(res.status === 401 ? "Sign in again in another tab" : "");
        waiting.current = waiting.current.slice(1);
        setQueue(waiting.current);
        setOffline(false);
        if (res.ok) {
          const line = data as Line;
          setLines((all) => [line, ...all.filter((l) => l.code !== line.code)]);
          setMessage({ ok: true, text: `${line.name}: ${line.quantity}` });
        } else {
          setMessage({ ok: false, text: data.error ?? "Not saved" });
          beep();
        }
      }
    } catch {
      setOffline(true);
    } finally {
      sending.current = false;
    }
  }, [url, beep]);

  useEffect(() => {
    if (!offline) return;
    const timer = setInterval(() => void pump(), RETRY_MS);
    return () => clearInterval(timer);
  }, [offline, pump]);

  useEffect(() => {
    if (queue.length === 0) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [queue.length]);

  // Another phone may be adding to the same count.
  const refresh = useCallback(async () => {
    const res = await fetch(url).catch(() => null);
    if (!res?.ok || waiting.current.length > 0) return;
    const data = (await res.json()) as { status: string; lines: Line[] };
    if (waiting.current.length > 0) return;
    if (data.status === "draft") setLines(data.lines);
    else router.refresh();
  }, [url, router]);

  useEffect(() => {
    const timer = setInterval(() => void refresh(), REFRESH_MS);
    return () => clearInterval(timer);
  }, [refresh]);

  function add(scan: Omit<Scan, "id">) {
    waiting.current = [...waiting.current, { id: uuid(), ...scan }];
    setQueue(waiting.current);
    void pump();
  }

  function onScan(e: React.FormEvent) {
    e.preventDefault();
    const quantity = Number(times);
    if (!code.trim()) return;
    if (!(quantity > 0)) {
      setMessage({ ok: false, text: "Quantity must be more than 0" });
      beep();
      return;
    }
    add({ code: code.trim(), quantity });
    setCode("");
    setTimes("1");
    field.current?.focus();
  }

  async function call(method: "PUT" | "DELETE", body: object) {
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch(url, { method, headers: JSON_HEADERS, body: JSON.stringify(body) });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? "Try again");
      return true;
    } catch (err) {
      setMessage({ ok: false, text: err instanceof Error ? err.message : "Try again" });
      return false;
    } finally {
      setBusy(false);
      setAsking(null);
    }
  }

  const missing = Math.max(0, tracked - lines.length);

  return (
    <div className="space-y-5">
      <Card>
        <CardContent className="space-y-3">
          <form onSubmit={onScan} className="flex flex-wrap items-end gap-2">
            <div className="min-w-0 flex-1 basis-52">
              <label htmlFor="count-code" className="mb-1 block text-sm font-medium">Scan or type a code</label>
              <Input
                id="count-code"
                ref={field}
                autoFocus
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                enterKeyHint="done"
                maxLength={60}
                className="h-12 text-base"
                value={code}
                onChange={(e) => setCode(e.target.value)}
              />
            </div>
            <div className="w-24">
              <label htmlFor="count-times" className="mb-1 block text-sm font-medium">Quantity</label>
              <Input
                id="count-times"
                inputMode="decimal"
                className="h-12 text-base"
                value={times}
                onFocus={(e) => e.target.select()}
                onChange={(e) => setTimes(e.target.value)}
              />
            </div>
            <Button type="submit" className="h-12">Add</Button>
          </form>
          <p className="text-xs text-[var(--muted)]">Leave out items set aside for orders that are already placed.</p>
          <p role="status" className={`min-h-6 text-base font-medium ${message?.ok ? "text-green-700" : "text-red-600"}`}>
            {message?.text}
          </p>
          {offline && (
            <p role="alert" className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
              Not connected, or signed out. {queue.length} scan{queue.length === 1 ? " is" : "s are"} waiting and will be sent
              automatically. Keep this page open.
            </p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-3">
          <h3 className="font-semibold">
            Counted <span className="font-normal text-[var(--muted)]">({lines.length} product{lines.length === 1 ? "" : "s"})</span>
          </h3>
          {lines.length === 0 ? (
            <p className="text-sm text-[var(--muted)]">Nothing scanned yet.</p>
          ) : (
            <ul className="divide-y divide-[var(--border)] text-sm">
              {lines.map((l) => (
                <li key={l.code} className="flex items-center gap-3 py-2">
                  <span className="min-w-0 flex-1">
                    <span className="block">{l.name}</span>
                    <span className="font-mono text-xs text-[var(--muted)]">{l.code}</span>
                  </span>
                  <div className="w-24 shrink-0">
                    <Input
                      key={l.quantity}
                      aria-label={`Counted quantity of ${l.name}`}
                      inputMode="decimal"
                      defaultValue={l.quantity}
                      className="text-right tabular-nums"
                      onFocus={(e) => e.target.select()}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") e.currentTarget.blur();
                      }}
                      onBlur={(e) => {
                        const typed = e.target.value.trim();
                        const quantity = Number(typed);
                        if (typed === "" || !Number.isFinite(quantity) || quantity < 0) e.target.value = String(l.quantity);
                        else if (quantity !== l.quantity) add({ code: l.code, quantity, set: true });
                      }}
                    />
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    aria-label={`Remove ${l.name} from the count`}
                    disabled={busy || queue.length > 0}
                    onClick={async () => {
                      if (await call("DELETE", { code: l.code })) setLines((all) => all.filter((x) => x.code !== l.code));
                    }}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-4">
          <label className="flex items-start gap-3 text-sm">
            <input type="checkbox" className="mt-0.5 h-4 w-4" checked={full} onChange={(e) => { setFull(e.target.checked); setAsking(null); }} />
            <span>
              <span className="font-medium">This is a full count of the store</span>
              <span className="block text-[var(--muted)]">Products not in the list are set to 0 there.</span>
            </span>
          </label>

          {asking ? (
            <div className="space-y-3 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
              <p>
                {asking === "discard"
                  ? `Delete this count and its ${lines.length} products? This can't be undone.`
                  : full
                    ? `Send ${lines.length} counted products? Up to ${missing} products you did not scan will be set to 0 in this store.`
                    : `Send ${lines.length} counted products? Products you did not scan keep their stock.`}
              </p>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  disabled={busy}
                  onClick={async () => {
                    if (asking === "discard") {
                      if (await call("DELETE", {})) router.push("/admin/inventory/count");
                    } else if (await call("PUT", { full })) router.refresh();
                  }}
                >
                  {asking === "discard" ? "Yes, delete the count" : "Yes, send to the POS"}
                </Button>
                <Button size="sm" variant="outline" disabled={busy} onClick={() => setAsking(null)}>Cancel</Button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              <Button disabled={busy || lines.length === 0 || queue.length > 0} onClick={() => setAsking("submit")}>
                Submit count
              </Button>
              <Button variant="outline" disabled={busy || queue.length > 0} onClick={() => setAsking("discard")}>
                Discard
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
