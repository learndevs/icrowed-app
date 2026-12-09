// Shared by the wheel UI and the server: the server picks the segment, the wheel just animates to it.

export type SpinPrizeKey = "none" | "p200" | "free" | "p500";
/** Percent chance of each prize; the four always add up to 100. Set in Admin → Settings. */
export type SpinOdds = Record<SpinPrizeKey, number>;

export const DEFAULT_SPIN_ODDS: SpinOdds = { none: 60, p200: 20, free: 10, p500: 10 };

/** Admin labels, in display order. */
export const SPIN_PRIZES: { key: SpinPrizeKey; label: string }[] = [
  { key: "none", label: "No win" },
  { key: "p200", label: "200 points" },
  { key: "free", label: "Free delivery" },
  { key: "p500", label: "500 points" },
];

export type SpinSegment = {
  key: SpinPrizeKey;
  label: string;
  sub: string;
  prize: "points" | "free_delivery" | "none";
  points: number;
  color: string;
};

const P200 = { key: "p200", label: "200", sub: "POINTS", prize: "points", points: 200 } as const;
const FREE = { key: "free", label: "FREE", sub: "DELIVERY", prize: "free_delivery", points: 0 } as const;
const P500 = { key: "p500", label: "500", sub: "POINTS", prize: "points", points: 500 } as const;
const MISS = { key: "none", label: "NO", sub: "WIN", prize: "none", points: 0 } as const;

/** Wheel look only, clockwise from the top. The odds come from SpinOdds, not from slice sizes. */
export const SPIN_SEGMENTS: SpinSegment[] = [
  { ...P500, color: "#db2777" },
  { ...MISS, color: "#cbd5e1" },
  { ...P200, color: "#0c4a6e" },
  { ...MISS, color: "#e2e8f0" },
  { ...FREE, color: "#f59e0b" },
  { ...MISS, color: "#cbd5e1" },
  { ...P200, color: "#0369a1" },
  { ...MISS, color: "#e2e8f0" },
  { ...MISS, color: "#cbd5e1" },
  { ...MISS, color: "#e2e8f0" },
];

/** Admin input → odds. Throws unless each is a whole number 0–100 and they add up to 100. */
export function parseSpinOdds(v: unknown): SpinOdds {
  const o = (v ?? {}) as Record<string, unknown>;
  const odds = {} as SpinOdds;
  for (const { key, label } of SPIN_PRIZES) {
    const n = Number(o[key]);
    if (!Number.isInteger(n) || n < 0 || n > 100) throw new Error(`${label} chance must be a whole number from 0 to 100`);
    odds[key] = n;
  }
  const total = SPIN_PRIZES.reduce((s, p) => s + odds[p.key], 0);
  if (total !== 100) throw new Error(`Spin chances must add up to 100% (now ${total}%)`);
  return odds;
}

/** Stored odds, or the defaults if the row is missing or broken. */
export function spinOddsOrDefault(v: unknown): SpinOdds {
  try {
    return parseSpinOdds(v);
  } catch {
    return DEFAULT_SPIN_ODDS;
  }
}

/** r1, r2 uniform in [0, 1). r1 picks the prize by the odds, r2 picks one of that prize's slices to land on. */
export function pickSpinSegment(r1: number, r2: number, odds: SpinOdds): number {
  let t = r1 * 100;
  let key: SpinPrizeKey = "none";
  for (const p of SPIN_PRIZES) {
    t -= odds[p.key];
    if (t < 0) {
      key = p.key;
      break;
    }
  }
  const slices = SPIN_SEGMENTS.flatMap((s, i) => (s.key === key ? [i] : []));
  return slices[Math.min(slices.length - 1, Math.floor(r2 * slices.length))];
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
