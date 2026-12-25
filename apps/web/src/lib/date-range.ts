export type RangeKey = "today" | "7d" | "30d" | "90d" | "custom";

/** `days` includes today. */
export const RANGE_PRESETS: Array<{ key: string; label: string; days: number }> = [
  { key: "today", label: "Today", days: 1 },
  { key: "7d", label: "7 days", days: 7 },
  { key: "30d", label: "30 days", days: 30 },
  { key: "90d", label: "90 days", days: 90 },
];

export const STORE_TIME_ZONE = "Asia/Colombo";
const DAY_MS = 86_400_000;

/** YYYY-MM-DD of a moment in Sri Lanka. */
export const storeDay = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: STORE_TIME_ZONE });
// Sri Lanka is UTC+5:30 all year.
export const startOfDay = (day: string) => new Date(`${day}T00:00:00+05:30`);

export function validDay(day: string | null | undefined): day is string {
  if (!day || !/^20\d{2}-\d{2}-\d{2}$/.test(day)) return false;
  const start = startOfDay(day);
  return !Number.isNaN(start.getTime()) && storeDay(start) === day;
}

/** First to last moment of the chosen days, in Sri Lankan time whatever the server's clock is set to. */
export function rangeToDates(
  range: string | null | undefined,
  fromParam?: string | null,
  toParam?: string | null,
  now = new Date(),
): { from: Date; to: Date } {
  const span = (first: string, last: string) => ({
    from: startOfDay(first),
    to: new Date(startOfDay(last).getTime() + DAY_MS - 1),
  });
  if (range === "custom" && validDay(fromParam) && validDay(toParam)) {
    return fromParam <= toParam ? span(fromParam, toParam) : span(toParam, fromParam);
  }
  const preset = RANGE_PRESETS.find((p) => p.key === range) ?? RANGE_PRESETS[2];
  return span(storeDay(new Date(now.getTime() - (preset.days - 1) * DAY_MS)), storeDay(now));
}

/** Every day in the range, so a day without sales shows as zero. */
export function daysInRange({ from, to }: { from: Date; to: Date }): string[] {
  const days: string[] = [];
  for (let t = from.getTime(); t <= to.getTime(); t += DAY_MS) days.push(storeDay(new Date(t)));
  return days;
}

export function rangeLabel({ from, to }: { from: Date; to: Date }): string {
  const fmt = (d: Date) =>
    d.toLocaleDateString("en-GB", { timeZone: STORE_TIME_ZONE, day: "numeric", month: "short", year: "numeric" });
  return fmt(from) === fmt(to) ? fmt(from) : `${fmt(from)} to ${fmt(to)}`;
}
