import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { countTrackedPosProducts, getStoreCount } from "@icrowd/database/queries";
import { Card, CardContent } from "@/components/ui/Card";
import { CountSheet } from "./CountSheet";

export default async function StoreCountPage({ params }: Readonly<{ params: Promise<{ id: string }> }>) {
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id < 1 || id > 2_147_483_647) notFound();
  const [count, tracked] = await Promise.all([getStoreCount(id), countTrackedPosProducts()]);
  if (!count) notFound();

  return (
    <div className="max-w-3xl space-y-5">
      <Link href="/admin/inventory/count" className="inline-flex items-center gap-1 text-sm text-[var(--muted)] hover:text-[var(--foreground)]">
        <ChevronLeft className="h-4 w-4" /> Store counts
      </Link>
      <h2 className="text-xl font-bold">
        {count.locationName} <span className="font-normal text-[var(--muted)]">count #{count.id}</span>
      </h2>
      {count.status === "draft" ? (
        <CountSheet id={count.id} initial={count.lines} tracked={tracked} />
      ) : (
        <Card>
          <CardContent className="space-y-3">
            <p className="text-sm text-[var(--muted)]">
              Submitted by {count.submittedBy}
              {count.fullCount ? ". Full count: products not listed were counted as 0." : "."}
            </p>
            <ul className="divide-y divide-[var(--border)] text-sm">
              {count.lines.map((l) => (
                <li key={l.code} className="flex justify-between gap-4 py-2">
                  <span className="min-w-0">
                    {l.name} <span className="font-mono text-xs text-[var(--muted)]">{l.code}</span>
                  </span>
                  <span className="shrink-0 font-semibold tabular-nums">{l.quantity}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
