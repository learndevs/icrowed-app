import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { getPosSyncState, latestPosSeq, listPosMismatches } from "@icrowd/database/queries";
import { Badge } from "@/components/ui/Badge";
import { Card, CardContent } from "@/components/ui/Card";
import { PosConnection } from "./PosConnection";

const LATE_AFTER_MS = 10 * 60 * 1000;
const when = (d: Date | null) =>
  d ? d.toLocaleString("en-LK", { timeZone: "Asia/Colombo", dateStyle: "medium", timeStyle: "short" }) : "Never";

export default async function PosConnectionPage() {
  const [state, latestSeq, lists] = await Promise.all([getPosSyncState(), latestPosSeq(), listPosMismatches()]);
  const on = state.mode === "pos";
  const late = !state.lastPushAt || Date.now() - state.lastPushAt.getTime() > LATE_AFTER_MS;
  const site = (process.env.NEXT_PUBLIC_APP_URL ?? "").replace(/\/$/, "");

  return (
    <div className="space-y-5">
      <Link href="/admin/inventory" className="inline-flex items-center gap-1 text-sm text-[var(--muted)] hover:text-[var(--foreground)]">
        <ChevronLeft className="h-4 w-4" /> Inventory
      </Link>
      <h2 className="text-xl font-bold">POS connection</h2>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardContent>
            <PosConnection mode={state.mode} hasToken={Boolean(state.tokenHash)} />
          </CardContent>
        </Card>
        <Card>
          <CardContent>
            <dl className="space-y-3 text-sm">
              <Fact label="Status">
                {!on ? <Badge>Off</Badge> : late ? <Badge variant="warning">No sync in 10 minutes</Badge> : <Badge variant="success">Working</Badge>}
              </Fact>
              <Fact label="Last sync">{when(state.lastPushAt)}</Fact>
              <Fact label="Last full sync">{when(state.lastFullAt)}</Fact>
              <Fact label="Waiting to be collected">{Math.max(0, latestSeq - state.appliedSeq)}</Fact>
              <Fact label="Address for the POS">
                <code className="break-all text-xs">{site}/api/pos-sync</code>
              </Fact>
            </dl>
          </CardContent>
        </Card>
      </div>

      {on && (
        <div className="grid gap-5 lg:grid-cols-2">
          <List
            title="Not on website"
            hint="In the POS, but no product here has this SKU (or two have it). Ignore the ones you sell only in the shop."
            total={Number(lists.notOnWebsite[0]?.total ?? 0)}
            rows={lists.notOnWebsite.map((r) => ({ key: r.code, name: r.name, sku: r.code }))}
          />
          <List
            title="Not in POS"
            hint="Sold here, but the POS does not know the SKU. These keep the stock you type on the website."
            total={Number(lists.notInPos[0]?.total ?? 0)}
            rows={lists.notInPos.map((r, i) => ({
              key: `${r.product_id}-${i}`,
              name: r.option ? `${r.name} · ${r.option}` : r.name,
              sku: r.sku,
              href: `/admin/products/${r.product_id}/edit`,
            }))}
          />
        </div>
      )}
    </div>
  );
}

function Fact({ label, children }: Readonly<{ label: string; children: React.ReactNode }>) {
  return (
    <div className="flex items-start justify-between gap-4">
      <dt className="shrink-0 text-[var(--muted)]">{label}</dt>
      <dd className="min-w-0 text-right font-medium">{children}</dd>
    </div>
  );
}

function List({ title, hint, total, rows }: Readonly<{
  title: string;
  hint: string;
  total: number;
  rows: { key: string; name: string; sku: string | null; href?: string }[];
}>) {
  return (
    <Card>
      <CardContent className="space-y-3">
        <div>
          <h3 className="font-semibold">
            {title} <span className="font-normal text-[var(--muted)]">({total})</span>
          </h3>
          <p className="text-xs text-[var(--muted)]">{hint}</p>
        </div>
        {rows.length === 0 ? (
          <p className="text-sm text-[var(--muted)]">Nothing here.</p>
        ) : (
          <ul className="max-h-96 divide-y divide-[var(--border)] overflow-y-auto text-sm">
            {rows.map((r) => (
              <li key={r.key} className="flex items-center justify-between gap-3 py-2">
                {r.href ? <Link href={r.href} className="min-w-0 truncate hover:underline">{r.name}</Link> : <span className="min-w-0 truncate">{r.name}</span>}
                <span className="shrink-0 font-mono text-xs text-[var(--muted)]">{r.sku ?? "no SKU"}</span>
              </li>
            ))}
          </ul>
        )}
        {total > rows.length && <p className="text-xs text-[var(--muted)]">Showing the first {rows.length}.</p>}
      </CardContent>
    </Card>
  );
}
