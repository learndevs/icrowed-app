// Shared by the wheel UI and the server: the server picks the segment, the wheel just animates to it.

export type SpinSegment = {
  label: string;
  sub: string;
  prize: "points" | "free_delivery";
  points: number;
  /** Chance out of 100. */
  weight: number;
  color: string;
};

const P200 = { label: "200", sub: "POINTS", prize: "points", points: 200 } as const;
const FREE = { label: "FREE", sub: "DELIVERY", prize: "free_delivery", points: 0 } as const;
const P500 = { label: "500", sub: "POINTS", prize: "points", points: 500 } as const;

/** Every slice wins. Totals: 200 pts 50%, free delivery 40%, 500 pts 10%. Clockwise from the top. */
export const SPIN_SEGMENTS: SpinSegment[] = [
  { ...P200, weight: 17, color: "#0c4a6e" },
  { ...FREE, weight: 13, color: "#f59e0b" },
  { ...P200, weight: 17, color: "#0369a1" },
  { ...P500, weight: 5, color: "#db2777" },
  { ...FREE, weight: 14, color: "#0c4a6e" },
  { ...P200, weight: 16, color: "#f59e0b" },
  { ...FREE, weight: 13, color: "#0369a1" },
  { ...P500, weight: 5, color: "#db2777" },
];

/** r is a uniform number in [0, 1). */
export function pickSegment(r: number, segments = SPIN_SEGMENTS): number {
  const total = segments.reduce((s, x) => s + x.weight, 0);
  let t = r * total;
  for (let i = 0; i < segments.length; i++) {
    t -= segments[i].weight;
    if (t < 0) return i;
  }
  return segments.length - 1;
}

/** "YYYY-MM" in Sri Lanka time, so the monthly reset happens at local midnight. */
export function spinPeriod(d = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Colombo",
    year: "numeric",
    month: "2-digit",
  })
    .format(d)
    .slice(0, 7);
}

/** "077 123 4567" / "+94 77…" → "9477…" for wa.me links. */
export function whatsappDigits(raw: string | null | undefined): string {
  return (raw ?? "").replace(/\D/g, "").replace(/^0/, "94");
}
