// The generator: greedy weekly-off assignment + coverage repair.
// It never trusts itself — the validator re-checks everything afterwards.

import {
  EngineInput,
  RosterEntryDraft,
  BrandProcessInput,
  CoverageCell,
} from "./types";
import { monthDates, groupWeeks, dayName, DAY_NAMES } from "./dates";
import { buildDemand, demandKey } from "./demand";
import { isOperatingDay } from "./demand";
import {
  buildAvailability,
  buildIndexes,
  isBrandHolidayFor,
  EmployeeIndex,
  Availability,
} from "./availability";

interface Ctx {
  input: EngineInput;
  dates: string[];
  holidayDates: Set<string>;
  bpMap: Map<number, BrandProcessInput>;
  idx: EmployeeIndex;
  avail: Availability;
  demand: Map<string, number>;
  entries: Map<string, RosterEntryDraft>; // `${empId}|${date}`
  /** employeeId -> weekStart -> weeklyOffDate */
  weeklyOffs: Map<number, Map<string, string>>;
  /** employeeId -> count of weekly offs that fell on Sunday (for fairness) */
  sundayOffs: Map<number, number>;
  /** employeeId -> weekday of their previous week's off (stability) */
  lastOffWeekday: Map<number, number>;
}

const key = (empId: number, date: string) => `${empId}|${date}`;

function getEntry(c: Ctx, empId: number, date: string): RosterEntryDraft {
  let e = c.entries.get(key(empId, date));
  if (!e) {
    e = { employeeId: empId, date, status: "WORKING", brandProcessId: null, coveringBrandProcessId: null, note: null };
    c.entries.set(key(empId, date), e);
  }
  return e;
}

/**
 * How many people cover a brand-process on a date.
 * A WORKING employee contributes to every brand-process they are assigned to
 * (a full-day shift can be split across that employee's brands).
 * A COVERING entry (float) contributes to every brand-process of the
 * covered brandProcess's brand (the float handles the brand that day).
 */
export function coverageFor(c: Ctx, bpId: number, date: string): number {
  const bp = c.bpMap.get(bpId);
  if (!bp) return 0;
  const brandId = bp.brandId;
  const assigned = new Set(c.idx.employeesByBP.get(bpId) ?? []);
  const coverers = new Set<number>();
  for (const empId of assigned) {
    const e = c.entries.get(key(empId, date));
    if (e && (e.status === "WORKING" || e.status === "COVERING")) coverers.add(empId);
  }
  for (const e of c.entries.values()) {
    if (e.date !== date || e.status !== "COVERING" || e.coveringBrandProcessId === null) continue;
    const coveredBP = c.bpMap.get(e.coveringBrandProcessId);
    if (coveredBP && coveredBP.brandId === brandId) coverers.add(e.employeeId);
  }
  return coverers.size;
}

/** Minimum slack across an employee's brand-processes if they take this date off. */
function offSafety(c: Ctx, empId: number, date: string): number {
  const bps = c.idx.assignmentsByEmployee.get(empId) ?? [];
  if (bps.length === 0) return 5; // float: generic slack
  let minSlack = Infinity;
  for (const bpId of bps) {
    const required = c.demand.get(demandKey(bpId, date)) ?? 0;
    const others = (c.idx.employeesByBP.get(bpId) ?? []).filter((id) => id !== empId);
    let workingOthers = 0;
    for (const id of others) {
      const e = c.entries.get(key(id, date));
      if (e && (e.status === "WORKING" || e.status === "COVERING")) workingOthers++;
    }
    minSlack = Math.min(minSlack, workingOthers - required);
  }
  return minSlack === Infinity ? 0 : minSlack;
}

/** Pick and record the weekly off for an employee for one week. */
function assignWeeklyOff(c: Ctx, empId: number, weekStart: string, days: string[], weekIndex: number) {
  const emp = c.idx.byId.get(empId)!;
  const myBPs = c.idx.assignmentsByEmployee.get(empId) ?? [];
  const podFloats = (c.idx.floatsByPod.get(emp.podId) ?? []).length;

  // float tickets this employee would consume if off on this date:
  // every brand-process of theirs that would fall below minimum
  const deficitIfOff = (date: string) => {
    let n = 0;
    for (const bpId of myBPs) {
      const required = c.demand.get(demandKey(bpId, date)) ?? 0;
      if (required === 0) continue;
      const others = (c.idx.employeesByBP.get(bpId) ?? []).filter((id) => id !== empId);
      let workingOthers = 0;
      for (const id of others) {
        const e = c.entries.get(key(id, date));
        if (e && (e.status === "WORKING" || e.status === "COVERING")) workingOthers++;
      }
      n += Math.max(0, required - workingOthers);
    }
    return n;
  };

  // existing uncovered demand in this pod on this date
  const podDeficit = (date: string) => {
    let n = 0;
    for (const bp of c.input.brandProcesses) {
      const assigned = c.idx.employeesByBP.get(bp.id) ?? [];
      if (assigned.length === 0) continue;
      if (c.idx.podsByEmployee.get(assigned[0]) !== emp.podId) continue;
      const required = c.demand.get(demandKey(bp.id, date)) ?? 0;
      const covered = coverageFor(c, bp.id, date);
      n += Math.max(0, required - covered);
    }
    return n;
  };

  // candidates: brand-closed days (ideal) plus days they would otherwise work
  let candidates = days.filter((d) => {
    const e = c.entries.get(key(empId, d));
    if (!e) return false;
    if (e.status === "HOLIDAY" && e.note === "Brand closed") return true;
    if (e.status !== "WORKING") return false;
    // taking this day off would need more float cover than the pod has
    if (myBPs.length > 0 && podDeficit(d) + deficitIfOff(d) > podFloats) return false;
    return true;
  });
  if (candidates.length === 0) {
    candidates = days.filter((d) => {
      const e = c.entries.get(key(empId, d));
      return e && (e.status === "WORKING" || (e.status === "HOLIDAY" && e.note === "Brand closed"));
    });
  }
  if (candidates.length === 0) return; // whole week is leave/holiday; validator will report

  const avgSunday = [...c.sundayOffs.values()].reduce((a, b) => a + b, 0) / Math.max(1, c.sundayOffs.size);
  const mySunday = c.sundayOffs.get(empId) ?? 0;
  const lastOff = c.lastOffWeekday.get(empId);

  let best = candidates[0];
  let bestScore = -Infinity;
  for (const d of candidates) {
    const wd = DAY_NAMES.indexOf(dayName(d));
    const e = c.entries.get(key(empId, d))!;
    const brandClosed = e.status === "HOLIDAY" && e.note === "Brand closed";
    let score = offSafety(c, empId, d) * 2;
    if (brandClosed) score += 100; // off on a day the brand doesn't operate costs nothing
    if (emp.preferredOffDay !== null && emp.preferredOffDay === wd) score += 10;
    if (wd === 6) score += (avgSunday - mySunday) * 2; // rotate Sundays fairly
    if (lastOff !== undefined && lastOff === wd) score += 8; // keep a stable off weekday (kills 7-day streaks)
    if (emp.isFloat) score += Math.max(0, podFloats - podDeficit(d)) * 3; // floats off when demand is low
    score += ((empId * 3 + weekIndex * 2) % 7 === wd ? 1 : 0); // deterministic spread
    if (score > bestScore) {
      bestScore = score;
      best = d;
    }
  }

  const e = getEntry(c, empId, best);
  e.status = "WEEKLY_OFF";
  e.brandProcessId = null;
  e.coveringBrandProcessId = null;
  if (!c.weeklyOffs.has(empId)) c.weeklyOffs.set(empId, new Map());
  c.weeklyOffs.get(empId)!.set(weekStart, best);
  c.lastOffWeekday.set(empId, DAY_NAMES.indexOf(dayName(best)));
  if (dayName(best) === "SUNDAY") c.sundayOffs.set(empId, (c.sundayOffs.get(empId) ?? 0) + 1);
}

/** Try to cover a deficit on a brand-process/date with float resources. */
function tryFloatCover(c: Ctx, bpId: number, date: string): boolean {
  const assigned = c.idx.employeesByBP.get(bpId) ?? [];
  const podId = assigned.length > 0 ? c.idx.podsByEmployee.get(assigned[0])! : null;
  const floatPods = podId !== null ? [podId] : [...c.idx.floatsByPod.keys()];
  const floats: number[] = [];
  for (const p of floatPods) floats.push(...(c.idx.floatsByPod.get(p) ?? []));

  const isPublicHoliday = c.holidayDates.has(date);
  const candidates = floats
    .filter((id) => {
      const e = c.entries.get(key(id, date));
      if (!e) return false;
      // idle float; on a public holiday a float may work to cover a
      // 365-day brand and earns a comp-off credit (documented assumption)
      const ok = e.status === "WORKING" || (e.status === "HOLIDAY" && isPublicHoliday);
      if (!ok) return false;
      if (e.coveringBrandProcessId !== null) return false; // already covering something today
      return true;
    })
    // rank: fewest covering assignments this month, then lowest id
    .sort((a, b) => (coveringCount(c, a) - coveringCount(c, b)) || a - b);

  if (candidates.length === 0) {
    // fallback: a float whose weekly off is this date — move their off
    // to another working day in the same week, then cover.
    const offToday = floats.filter((id2) => {
      const e = c.entries.get(key(id2, date));
      return e && e.status === "WEEKLY_OFF" && c.weeklyOffs.get(id2)?.get(weekStartOf(date)) === date;
    });
    for (const f of offToday) {
      const ws = weekStartOf(date);
      const alt = weekDaysOf(c, ws).find((d) => {
        const e = c.entries.get(key(f, d));
        return d !== date && e && e.status === "WORKING" && e.coveringBrandProcessId === null;
      });
      if (!alt) continue;
      const altEntry = getEntry(c, f, alt);
      altEntry.status = "WEEKLY_OFF";
      altEntry.note = "Weekly off (moved to cover a gap)";
      c.weeklyOffs.get(f)!.set(ws, alt);
      const e = getEntry(c, f, date);
      e.status = "COVERING";
      e.coveringBrandProcessId = bpId;
      e.note = `Float cover for ${c.bpMap.get(bpId)?.brandName ?? bpId}`;
      return true;
    }
    return false;
  }
  const pick = candidates[0];
  const e = getEntry(c, pick, date);
  e.status = "COVERING";
  e.coveringBrandProcessId = bpId;
  const compOff = isPublicHoliday ? " (comp-off credit earned)" : "";
  e.note = `Float cover for ${c.bpMap.get(bpId)?.brandName ?? bpId}${compOff}`;
  return true;
}

function coveringCount(c: Ctx, empId: number): number {
  let n = 0;
  for (const e of c.entries.values()) if (e.employeeId === empId && e.status === "COVERING") n++;
  return n;
}

/** Try to move an assigned employee's weekly off off this date so they can cover. */
function trySwapOff(c: Ctx, bpId: number, date: string): boolean {
  const assigned = c.idx.employeesByBP.get(bpId) ?? [];
  const ws = c.dates.length > 0 ? weekStartOf(date) : "";
  for (const empId of assigned) {
    const e = c.entries.get(key(empId, date));
    if (!e || e.status !== "WEEKLY_OFF") continue;
    const wk = c.weeklyOffs.get(empId)?.get(ws);
    if (!wk || wk !== date) continue;
    // find another day this week where they can take the off instead
    const weekDays = weekDaysOf(c, ws);
    for (const d of weekDays) {
      if (d === date) continue;
      const target = c.entries.get(key(empId, d));
      if (!target || target.status !== "WORKING") continue;
      if (offSafety(c, empId, d) >= 0) {
        // move the off
        target.status = "WEEKLY_OFF";
        target.brandProcessId = null;
        e.status = "WORKING";
        e.brandProcessId = c.idx.primaryBPByEmployee.get(empId) ?? null;
        c.weeklyOffs.get(empId)!.set(ws, d);
        return true;
      }
    }
  }
  return false;
}

function weekStartOf(date: string): string {
  const [y, m, d] = date.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const wd = (dt.getUTCDay() + 6) % 7;
  dt.setUTCDate(dt.getUTCDate() - wd);
  return dt.toISOString().slice(0, 10);
}

function weekDaysOf(c: Ctx, ws: string): string[] {
  return c.dates.filter((d) => weekStartOf(d) === ws);
}

export function generateRoster(input: EngineInput): {
  entries: RosterEntryDraft[];
  coverage: CoverageCell[];
} {
  const dates = monthDates(input.month);
  const holidayDates = new Set(input.holidays.map((h) => h.date));
  const bpMap = new Map(input.brandProcesses.map((b) => [b.id, b]));
  const idx = buildIndexes(input.employees, input.assignments);
  const avail = buildAvailability(input.leaves);
  const demand = buildDemand(input.brandProcesses, dates, holidayDates);

  const c: Ctx = {
    input,
    dates,
    holidayDates,
    bpMap,
    idx,
    avail,
    demand,
    entries: new Map(),
    weeklyOffs: new Map(),
    sundayOffs: new Map(),
    lastOffWeekday: new Map(),
  };

  // 1. base entries
  for (const emp of input.employees) {
    if (!emp.isActive) continue;
    for (const date of dates) {
      const e = getEntry(c, emp.id, date);
      const leave = avail.leaveAt.get(`${emp.id}|${date}`);
      if (leave) {
        e.status = leave.type === "COMP_OFF" ? "COMP_OFF" : "LEAVE";
        e.brandProcessId = null;
        continue;
      }
      if (isBrandHolidayFor(idx, bpMap, emp.id, date, holidayDates)) {
        e.status = "HOLIDAY";
        e.brandProcessId = null;
        continue;
      }
      // brand-closed days (weekends, non-holiday): off, but available
      // to become the designated WEEKLY_OFF for that week
      const myBPs = idx.assignmentsByEmployee.get(emp.id) ?? [];
      if (myBPs.length > 0) {
        const anyOperating = myBPs.some((bpId) => {
          const bp = bpMap.get(bpId);
          return !bp || isOperatingDay(bp, date, holidayDates);
        });
        if (!anyOperating) {
          e.status = "HOLIDAY";
          e.brandProcessId = null;
          e.note = "Brand closed";
          continue;
        }
      }
      e.status = "WORKING";
      e.brandProcessId = idx.primaryBPByEmployee.get(emp.id) ?? null;
    }
  }

  // 2. weekly offs, week by week
  const weeks = groupWeeks(dates);
  for (let w = 0; w < weeks.length; w++) {
    const { start, days } = weeks[w];
    if (days.length < 5) continue; // partial week at the month boundary (handled by the adjacent month)
    // most constrained employees first: sole resources before floats
    const order = [...input.employees]
      .filter((e) => e.isActive)
      .sort((a, b) => {
        const aSole = isSoleResource(c, a.id) ? 0 : 1;
        const bSole = isSoleResource(c, b.id) ? 0 : 1;
        if (aSole !== bSole) return aSole - bSole;
        return (b.isFloat ? 0 : 1) - (a.isFloat ? 0 : 1); // non-floats first
      });
    for (const emp of order) assignWeeklyOff(c, emp.id, start, days, w);
  }

  // 3. repair coverage: floats first, then off-swaps
  for (let pass = 0; pass < 2; pass++) {
    for (const date of dates) {
      for (const bp of input.brandProcesses) {
        const required = demand.get(demandKey(bp.id, date)) ?? 0;
        if (required === 0) continue;
        let covered = coverageFor(c, bp.id, date);
        while (covered < required) {
          const acted =
            pass === 0
              ? tryFloatCover(c, bp.id, date) || trySwapOff(c, bp.id, date)
              : trySwapOff(c, bp.id, date) || tryFloatCover(c, bp.id, date);
          if (!acted) break;
          covered = coverageFor(c, bp.id, date);
        }
      }
    }
  }

  // 4. coverage summary
  const coverage: CoverageCell[] = [];
  for (const bp of input.brandProcesses) {
    for (const date of dates) {
      const required = demand.get(demandKey(bp.id, date)) ?? 0;
      coverage.push({
        date,
        brandProcessId: bp.id,
        required,
        covered: coverageFor(c, bp.id, date),
      });
    }
  }

  return { entries: [...c.entries.values()], coverage };
}

function isSoleResource(c: Ctx, empId: number): boolean {
  const bps = c.idx.assignmentsByEmployee.get(empId) ?? [];
  return bps.some((bpId) => (c.idx.employeesByBP.get(bpId) ?? []).length === 1);
}
