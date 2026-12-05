// Date helpers. Weeks run Monday-Sunday. Dates are "YYYY-MM-DD" strings.

export const DAY_NAMES = [
  "MONDAY",
  "TUESDAY",
  "WEDNESDAY",
  "THURSDAY",
  "FRIDAY",
  "SATURDAY",
  "SUNDAY",
] as const;

export type DayName = (typeof DAY_NAMES)[number];

export function parseISO(d: string): { y: number; m: number; day: number } {
  const [y, m, day] = d.split("-").map(Number);
  return { y, m, day };
}

export function toISO(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/** All dates of a month ("YYYY-MM"), in order. */
export function monthDates(month: string): string[] {
  const [y, m] = month.split("-").map(Number);
  const days = new Date(y, m, 0).getDate();
  const out: string[] = [];
  for (let d = 1; d <= days; d++) out.push(`${month}-${String(d).padStart(2, "0")}`);
  return out;
}

/** 0 = Monday .. 6 = Sunday */
export function weekday(d: string): number {
  const { y, m, day } = parseISO(d);
  const js = new Date(Date.UTC(y, m - 1, day)).getUTCDay(); // 0=Sun
  return (js + 6) % 7;
}

export function dayName(d: string): DayName {
  return DAY_NAMES[weekday(d)];
}

/** Monday of the ISO week containing d, as YYYY-MM-DD. */
export function weekStart(d: string): string {
  const { y, m, day } = parseISO(d);
  const date = new Date(Date.UTC(y, m - 1, day));
  const wd = (date.getUTCDay() + 6) % 7;
  date.setUTCDate(date.getUTCDate() - wd);
  return toISO(date);
}

/** Group a list of dates into weeks: [{ start, days: [...] }] in order. */
export function groupWeeks(dates: string[]): { start: string; days: string[] }[] {
  const map = new Map<string, string[]>();
  for (const d of dates) {
    const k = weekStart(d);
    if (!map.has(k)) map.set(k, []);
    map.get(k)!.push(d);
  }
  return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([start, days]) => ({ start, days }));
}

export function addDays(d: string, n: number): string {
  const { y, m, day } = parseISO(d);
  const date = new Date(Date.UTC(y, m - 1, day));
  date.setUTCDate(date.getUTCDate() + n);
  return toISO(date);
}
