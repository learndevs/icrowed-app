/** Page number from the address bar: anything that is not a whole number from 1 up means page 1. */
export function pageNumber(value: string | null | undefined): number {
  return /^[1-9]\d{0,6}$/.test(value ?? "") ? Number(value) : 1;
}

export const pageCount = (total: number, pageSize: number) => Math.max(1, Math.ceil(total / pageSize));

/** Pages to offer: first, last, and the ones around the current page. null is a gap ("…"). */
export function pagesToShow(page: number, last: number): (number | null)[] {
  const pages: (number | null)[] = [];
  for (let p = 1; p <= last; p++) {
    const near = p === 1 || p === last || Math.abs(p - page) <= 1;
    // A gap of a single page shows that page instead of dots.
    const fillsGap = (p === 2 && page === 4) || (p === last - 1 && page === last - 3);
    if (near || fillsGap) pages.push(p);
    else if (pages.at(-1) !== null) pages.push(null);
  }
  return pages;
}
