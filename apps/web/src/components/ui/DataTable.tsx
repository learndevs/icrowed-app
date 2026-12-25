import Link from "next/link";
import { pageCount, pagesToShow } from "@/lib/pagination";
import { cn } from "@/lib/utils";
import { ReactNode } from "react";

export interface Column<T> {
  key: string;
  header: ReactNode;
  className?: string;
  render?: (row: T) => ReactNode;
  accessor?: (row: T) => ReactNode;
}

interface DataTableProps<T> {
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  empty?: ReactNode;
  onRowClick?: (row: T) => void;
  className?: string;
}

export function DataTable<T>({
  columns,
  rows,
  rowKey,
  empty,
  onRowClick,
  className,
}: DataTableProps<T>) {
  if (rows.length === 0 && empty) {
    return <>{empty}</>;
  }
  return (
    <div className={cn("overflow-x-auto", className)}>
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-xs text-[var(--muted)] border-b border-[var(--border)]">
            {columns.map((c) => (
              <th
                key={c.key}
                className={cn("py-3 pr-4 font-medium", c.className)}
              >
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--border)]">
          {rows.map((row) => (
            <tr
              key={rowKey(row)}
              onClick={onRowClick ? () => onRowClick(row) : undefined}
              className={cn(
                "hover:bg-[var(--surface)]",
                onRowClick && "cursor-pointer"
              )}
            >
              {columns.map((c) => (
                <td key={c.key} className={cn("py-3 pr-4", c.className)}>
                  {c.render ? c.render(row) : c.accessor ? c.accessor(row) : null}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Pagination({
  page,
  pageSize,
  total,
  basePath,
  searchParams,
}: {
  page: number;
  pageSize: number;
  total: number;
  basePath: string;
  searchParams?: Record<string, string | undefined>;
}) {
  const last = pageCount(total, pageSize);
  const buildHref = (p: number) => {
    const params = new URLSearchParams();
    Object.entries(searchParams ?? {}).forEach(([k, v]) => {
      if (v) params.set(k, v);
    });
    if (p > 1) params.set("page", String(p));
    const query = params.toString();
    return query ? `${basePath}?${query}` : basePath;
  };
  const box = "h-9 min-w-9 px-2.5 inline-flex items-center justify-center rounded-lg border text-sm";
  const link = (label: ReactNode, to: number, name?: string) =>
    to < 1 || to > last ? (
      <span aria-disabled="true" className={cn(box, "border-[var(--border)] bg-white opacity-50")}>{label}</span>
    ) : (
      <Link href={buildHref(to)} aria-label={name} className={cn(box, "border-[var(--border)] bg-white text-[var(--foreground)] hover:bg-[var(--surface)]")}>
        {label}
      </Link>
    );

  return (
    <nav aria-label="Pages" className="flex flex-wrap items-center justify-between gap-3 text-xs text-[var(--muted)] pt-3">
      <span>
        {total === 0 ? "None" : `Showing ${(page - 1) * pageSize + 1}–${Math.min(page * pageSize, total)} of ${total}`}
      </span>
      {last > 1 && (
        <div className="flex items-center gap-1.5">
          {link("Prev", page - 1, "Previous page")}
          {pagesToShow(page, last).map((p, i) => (
            <span key={p ?? `gap-${i}`} className="hidden sm:inline-flex">
              {p === null ? (
                <span className="px-1">…</span>
              ) : p === page ? (
                <span aria-current="page" className={cn(box, "border-transparent bg-[var(--color-primary)] font-medium text-white")}>{p}</span>
              ) : (
                link(p, p, `Page ${p}`)
              )}
            </span>
          ))}
          <span className="px-1 sm:hidden">{page} / {last}</span>
          {link("Next", page + 1, "Next page")}
        </div>
      )}
    </nav>
  );
}
