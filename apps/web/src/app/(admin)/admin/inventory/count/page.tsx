import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { getPosSyncState, listStoreCounts } from "@icrowd/database/queries";
import { Badge } from "@/components/ui/Badge";
import { Card, CardContent } from "@/components/ui/Card";
import { StartCount } from "./StartCount";

const when = (d: Date) => d.toLocaleString("en-LK", { timeZone: "Asia/Colombo", dateStyle: "medium", timeStyle: "short" });

export default async function StoreCountsPage() {
  const [state, counts] = await Promise.all([getPosSyncState(), listStoreCounts()]);

  return (
    <div className="space-y-5">
      <Link href="/admin/inventory" className="inline-flex items-center gap-1 text-sm text-[var(--muted)] hover:text-[var(--foreground)]">
        <ChevronLeft className="h-4 w-4" /> Inventory
      </Link>
      <h2 className="text-xl font-bold">Store count</h2>

      <Card>
        <CardContent>
          {state.mode !== "pos" ? (
            <p className="text-sm">
              Counts are sent to the POS, and the POS does not manage stock yet.{" "}
              <Link href="/admin/inventory/pos" className="font-medium underline">Open POS connection</Link>
            </p>
          ) : state.locations.length === 0 ? (
            <p className="text-sm">
              The POS has not sent any stores to count yet. In the POS, tick the stores this website may count, then sync.
            </p>
          ) : (
            <StartCount locations={state.locations} />
          )}
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-3">
          <h3 className="font-semibold">Counts</h3>
          {counts.length === 0 ? (
            <p className="text-sm text-[var(--muted)]">No counts yet.</p>
          ) : (
            <ul className="divide-y divide-[var(--border)] text-sm">
              {counts.map((c) => (
                <li key={c.id}>
                  <Link href={`/admin/inventory/count/${c.id}`} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3 hover:underline">
                    <span className="min-w-0">
                      <span className="font-medium">{c.locationName}</span>{" "}
                      <span className="text-[var(--muted)]">
                        #{c.id} · {when(c.submittedAt ?? c.createdAt)} · {c.products} product{c.products === 1 ? "" : "s"}
                        {c.fullCount ? " · full count" : ""}
                      </span>
                    </span>
                    {c.status === "draft" ? (
                      <Badge variant="warning">Open</Badge>
                    ) : c.collected ? (
                      <Badge variant="success">Collected by POS</Badge>
                    ) : (
                      <Badge>Waiting for POS</Badge>
                    )}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
