// Demand: which brand-processes need how many people, per date.
import { BrandProcessInput, CalendarType } from "./types";
import { dayName } from "./dates";

export function isOperatingDay(
  bp: BrandProcessInput,
  date: string,
  holidayDates: Set<string>,
): boolean {
  const day = dayName(date);
  const isHoliday = holidayDates.has(date);
  switch (bp.calendarType) {
    case "ALWAYS_365":
      return true;
    case "DAILY_EXCEPT_HOLIDAYS":
      return !isHoliday;
    case "NO_SUNDAY":
      return day !== "SUNDAY" && !isHoliday;
    case "MON_TO_FRI":
      return day !== "SATURDAY" && day !== "SUNDAY" && !isHoliday;
  }
}

export function requiredStaff(bp: BrandProcessInput, date: string): number {
  const override = bp.minStaffOverrides[dayName(date)];
  if (override !== undefined) return override;
  return bp.minStaffDefault;
}

/**
 * The demand grid: for every (brand-process, date) in the month,
 * required staff (0 on non-operating days).
 */
export function buildDemand(
  brandProcesses: BrandProcessInput[],
  dates: string[],
  holidayDates: Set<string>,
): Map<string, number> {
  // key: `${bpId}|${date}`
  const grid = new Map<string, number>();
  for (const bp of brandProcesses) {
    for (const date of dates) {
      const required = isOperatingDay(bp, date, holidayDates) ? requiredStaff(bp, date) : 0;
      grid.set(`${bp.id}|${date}`, required);
    }
  }
  return grid;
}

export function demandKey(bpId: number, date: string): string {
  return `${bpId}|${date}`;
}
