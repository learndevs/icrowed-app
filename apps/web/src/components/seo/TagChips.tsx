import Link from "next/link";
import type { TagChip } from "@/lib/price-list";

const VISIBLE_TAGS = 6;

function ChipRow({ tags }: { tags: TagChip[] }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {tags.map((tag) => (
        <Link
          key={tag.label}
          href={tag.href}
          className="rounded-full border border-gray-200 bg-gray-50 px-3 py-1 text-xs font-medium text-gray-600 hover:border-gray-300 hover:text-gray-900"
        >
          {tag.label}
        </Link>
      ))}
    </div>
  );
}

/**
 * Visible, clickable keyword-tag row (otc.lk / LuxuryX "Keywords:" pattern) —
 * genuine internal links rather than meta-only keyword stuffing.
 */
export function TagChips({ tags }: { tags: TagChip[] }) {
  if (tags.length === 0) return null;
  const more = tags.slice(VISIBLE_TAGS);

  return (
    <div className="border-t border-gray-100 pt-4">
      <ChipRow tags={tags.slice(0, VISIBLE_TAGS)} />
      {/* <details> keeps the hidden links in the page HTML for search engines. */}
      {more.length > 0 && (
        <details className="group mt-2">
          <summary className="inline-block cursor-pointer list-none py-1 text-xs font-semibold text-sky-700 hover:text-sky-900 [&::-webkit-details-marker]:hidden">
            <span className="group-open:hidden">Show {more.length} more</span>
            <span className="hidden group-open:inline">Show less</span>
          </summary>
          <div className="mt-1.5">
            <ChipRow tags={more} />
          </div>
        </details>
      )}
    </div>
  );
}
