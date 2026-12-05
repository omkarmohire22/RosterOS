// The validator: an independent, full re-check of a roster.
// It never trusts the generator — the same code runs after manual edits.

import {
  EngineInput,
  Issue,
  RosterEntryDraft,
  BrandProcessInput,
  SuggestedFix,
} from "./types";
import { monthDates, dayName, groupWeeks, addDays } from "./dates";
import { isOperatingDay, requiredStaff, demandKey, buildDemand } from "./demand";
import { buildAvailability, buildIndexes, isBrandHolidayFor } from "./availability";

const key = (empId: number, date: string) => `${empId}|${date}`;

export interface ValidationDeps {
  input: EngineInput;
}

function fmtBP(bp: BrandProcessInput): string {
  return `${bp.brandName} — ${bp.processName}`;
}

export function validateRoster(
  input: EngineInput,
  entries: RosterEntryDraft[],
): { issues: Issue[] } {
  const issues: Issue[] = [];
  const dates = monthDates(input.month);
  const holidayDates = new Set(input.holidays.map((h) => h.date));
  const bpMap = new Map(input.brandProcesses.map((b) => [b.id, b]));
  const idx = buildIndexes(input.employees, input.assignments);
  const avail = buildAvailability(input.leaves);
  const empMap = new Map(input.employees.map((e) => [e.id, e]));
  const entryMap = new Map(entries.map((e) => [key(e.employeeId, e.date), e]));

  // ---- per employee, per date checks ----
  for (const emp of input.employees) {
    if (!emp.isActive) continue;
    for (const date of dates) {
      const e = entryMap.get(key(emp.id, date));
      if (!e) {
        issues.push({
          type: "MISSING_WEEKLY_OFF",
          severity: "ERROR",
          date,
          employeeId: emp.id,
          brandProcessId: null,
          message: `${emp.name} has no roster entry on ${date}.`,
          suggestedFixes: [],
        });
        continue;
      }

      // leave conflict
      const leave = avail.leaveAt.get(`${emp.id}|${date}`);
      if (leave && (e.status === "WORKING" || e.status === "COVERING")) {
        issues.push({
          type: "LEAVE_CONFLICT",
          severity: "ERROR",
          date,
          employeeId: emp.id,
          brandProcessId: null,
          message: `${emp.name} is scheduled to work on ${date} but has approved ${leave.type} leave.`,
          suggestedFixes: [],
        });
      }

      // calendar violation: working when every brand-process they are
      // assigned to is closed that day (multi-brand employees may work
      // any of their operating brands)
      if (e.status === "WORKING") {
        const myBPs = idx.assignmentsByEmployee.get(emp.id) ?? [];
        const anyOperating =
          myBPs.length === 0 ||
          myBPs.some((bpId) => {
            const bp2 = bpMap.get(bpId);
            return !bp2 || isOperatingDay(bp2, date, holidayDates);
          });
        if (!anyOperating) {
          const shownBP = e.brandProcessId !== null ? bpMap.get(e.brandProcessId) : null;
          issues.push({
            type: "CALENDAR_VIOLATION",
            severity: "ERROR",
            date,
            employeeId: emp.id,
            brandProcessId: e.brandProcessId,
            message: `${emp.name} is working ${shownBP ? fmtBP(shownBP) : "a closed brand"} on ${date} but none of their brand-processes operate that day.`,
            suggestedFixes: [],
          });
        }
      }

      // double booked: covering while already working a primary brand
      if (e.status === "COVERING" && e.coveringBrandProcessId !== null) {
        const assigned = idx.assignmentsByEmployee.get(emp.id) ?? [];
        if (assigned.length > 0) {
          issues.push({
            type: "DOUBLE_BOOKED",
            severity: "ERROR",
            date,
            employeeId: emp.id,
            brandProcessId: e.coveringBrandProcessId,
            message: `${emp.name} (a regular assignee) is marked as covering on ${date}; covering is reserved for float resources.`,
            suggestedFixes: [],
          });
        }
      }
    }
  }

  // two entries same employee/date should be impossible, but check
  const seen = new Set<string>();
  for (const e of entries) {
    const k = key(e.employeeId, e.date);
    if (seen.has(k)) {
      issues.push({
        type: "DOUBLE_BOOKED",
        severity: "ERROR",
        date: e.date,
        employeeId: e.employeeId,
        brandProcessId: null,
        message: `${empMap.get(e.employeeId)?.name ?? e.employeeId} has multiple roster entries on ${e.date}.`,
        suggestedFixes: [],
      });
    }
    seen.add(k);
  }

  // ---- weekly off checks ----
  const weeks = groupWeeks(dates);
  for (const emp of input.employees) {
    if (!emp.isActive) continue;
    for (const { days } of weeks) {
      if (days.length < 5) continue; // partial boundary week: adjacent month owns it
      const offs = entries.filter(
        (e) => e.employeeId === emp.id && days.includes(e.date) && e.status === "WEEKLY_OFF",
      );
      if (offs.length === 0) {
        issues.push({
          type: "MISSING_WEEKLY_OFF",
          severity: "ERROR",
          date: days[0],
          employeeId: emp.id,
          brandProcessId: null,
          message: `${emp.name} has no weekly off in the week of ${days[0]}.`,
          suggestedFixes: [],
        });
      } else if (offs.length > 1) {
        issues.push({
          type: "MISSING_WEEKLY_OFF",
          severity: "WARNING",
          date: days[0],
          employeeId: emp.id,
          brandProcessId: null,
          message: `${emp.name} has ${offs.length} weekly offs in the week of ${days[0]}; exactly 1 is expected.`,
          suggestedFixes: [],
        });
      } else if (emp.preferredOffDay !== null) {
        const wd = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY"].indexOf(
          dayName(offs[0].date),
        );
        if (wd !== emp.preferredOffDay) {
          issues.push({
            type: "PREFERENCE_VIOLATED",
            severity: "WARNING",
            date: offs[0].date,
            employeeId: emp.id,
            brandProcessId: null,
            message: `${emp.name} prefers ${["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"][emp.preferredOffDay]} off but got ${dayName(offs[0].date)} (${offs[0].date}).`,
            suggestedFixes: [],
          });
        }
      }
    }
  }

  // ---- consecutive working days ----
  for (const emp of input.employees) {
    if (!emp.isActive) continue;
    let run = 0;
    let runStart: string | null = null;
    for (const date of dates) {
      const e = entryMap.get(key(emp.id, date));
      const working = e && (e.status === "WORKING" || e.status === "COVERING");
      if (working) {
        if (run === 0) runStart = date;
        run++;
      } else {
        if (run > 6 && runStart) {
          issues.push({
            type: "CONSECUTIVE_DAYS",
            severity: "WARNING",
            date: runStart,
            employeeId: emp.id,
            brandProcessId: null,
            message: `${emp.name} works ${run} consecutive days starting ${runStart} (limit 6).`,
            suggestedFixes: [],
          });
        }
        run = 0;
      }
    }
    if (run > 6 && runStart) {
      issues.push({
        type: "CONSECUTIVE_DAYS",
        severity: "WARNING",
        date: runStart,
        employeeId: emp.id,
        brandProcessId: null,
        message: `${emp.name} works ${run} consecutive days starting ${runStart} (limit 6).`,
        suggestedFixes: [],
      });
    }
  }

  // ---- coverage ----
  const demand = buildDemand(input.brandProcesses, dates, holidayDates);
  const coverageOf = (bpId: number, date: string): number => {
    const bp = bpMap.get(bpId);
    if (!bp) return 0;
    const isBlocked = (id: number) => avail.leaveAt.has(`${id}|${date}`);
    const assigned = idx.employeesByBP.get(bpId) ?? [];
    const coverers = new Set<number>();
    for (const id of assigned) {
      const e = entryMap.get(key(id, date));
      if (e && (e.status === "WORKING" || e.status === "COVERING") && !isBlocked(id)) coverers.add(id);
    }
    for (const e of entries) {
      if (e.date !== date || e.status !== "COVERING" || e.coveringBrandProcessId === null) continue;
      if (isBlocked(e.employeeId)) continue;
      const coveredBP = bpMap.get(e.coveringBrandProcessId);
      if (coveredBP && coveredBP.brandId === bp.brandId) coverers.add(e.employeeId);
    }
    return coverers.size;
  };

  for (const bp of input.brandProcesses) {
    for (const date of dates) {
      const required = demand.get(demandKey(bp.id, date)) ?? 0;
      if (required === 0) continue;
      const covered = coverageOf(bp.id, date);
      if (covered === 0) {
        issues.push({
          type: "NO_COVERAGE",
          severity: "ERROR",
          date,
          employeeId: null,
          brandProcessId: bp.id,
          message: `${fmtBP(bp)} has no coverage on ${date} (${dayName(date)}); ${required} required.`,
          suggestedFixes: suggestFloats(input, idx, entryMap, bp, date),
        });
      } else if (covered < required) {
        issues.push({
          type: "UNDERSTAFFED",
          severity: "ERROR",
          date,
          employeeId: null,
          brandProcessId: bp.id,
          message: `${fmtBP(bp)} is understaffed on ${date} (${dayName(date)}): ${covered}/${required}.`,
          suggestedFixes: suggestFloats(input, idx, entryMap, bp, date),
        });
      }
    }

    // sole-resource structural risk
    const assigned = idx.employeesByBP.get(bp.id) ?? [];
    if (assigned.length === 1 && bp.calendarType === "ALWAYS_365") {
      const emp = empMap.get(assigned[0]);
      issues.push({
        type: "SOLE_RESOURCE_RISK",
        severity: "WARNING",
        date: null,
        employeeId: assigned[0],
        brandProcessId: bp.id,
        message: `${fmtBP(bp)} runs 365 days with a single resource (${emp?.name}). Any weekly off or leave creates a gap; a float must cover.`,
        suggestedFixes: [],
      });
    }
  }

  return { issues };
}

/** Rank backup (float) suggestions for a brand-process on a date. */
function suggestFloats(
  input: EngineInput,
  idx: ReturnType<typeof buildIndexes>,
  entryMap: Map<string, RosterEntryDraft>,
  bp: BrandProcessInput,
  date: string,
): SuggestedFix[] {
  const key = (empId: number, date: string) => `${empId}|${date}`;
  const assigned = idx.employeesByBP.get(bp.id) ?? [];
  const podId = assigned.length > 0 ? idx.podsByEmployee.get(assigned[0]) ?? null : null;
  const fixes: SuggestedFix[] = [];

  // same-pod floats who are free that day
  const floats = podId !== null ? idx.floatsByPod.get(podId) ?? [] : [];
  const free = floats.filter((id) => {
    const e = entryMap.get(key(id, date));
    return e && (e.status === "WORKING" || e.status === "COVERING") && (e.coveringBrandProcessId === null || e.coveringBrandProcessId === bp.id);
  });
  // lowest workload first: count working days this month
  const workload = (id: number) =>
    [...entryMap.values()].filter((e) => e.employeeId === id && (e.status === "WORKING" || e.status === "COVERING")).length;
  free.sort((a, b) => workload(a) - workload(b) || a - b);

  for (const f of free.slice(0, 3)) {
    fixes.push({
      kind: "ASSIGN_FLOAT",
      description: `Assign float ${input.employees.find((e) => e.id === f)?.name} (same pod) to cover ${fmtBP(bp)} on ${date}.`,
      employeeId: f,
      date,
      brandProcessId: bp.id,
    });
  }

  // swap: assigned employee whose weekly off is this date
  for (const id of assigned) {
    const e = entryMap.get(key(id, date));
    if (e && e.status === "WEEKLY_OFF") {
      fixes.push({
        kind: "SWAP_OFF",
        description: `Move ${input.employees.find((x) => x.id === id)?.name}'s weekly off off ${date} so they cover ${fmtBP(bp)}.`,
        employeeId: id,
        date,
        brandProcessId: bp.id,
      });
    }
  }

  return fixes;
}

export { fmtBP };
