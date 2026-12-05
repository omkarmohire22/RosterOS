// Compute the coverage grid from any set of entries (generator output,
// a stored roster, or a manually edited one).

import { EngineInput, RosterEntryDraft, CoverageCell, BrandProcessInput } from "./types";
import { monthDates } from "./dates";
import { buildDemand, demandKey } from "./demand";
import { buildIndexes } from "./availability";

export function computeCoverage(
  input: EngineInput,
  entries: RosterEntryDraft[],
): CoverageCell[] {
  const dates = monthDates(input.month);
  const holidayDates = new Set(input.holidays.map((h) => h.date));
  const bpMap = new Map(input.brandProcesses.map((b) => [b.id, b]));
  const idx = buildIndexes(input.employees, input.assignments);
  const demand = buildDemand(input.brandProcesses, dates, holidayDates);
  const entryMap = new Map(entries.map((e) => [`${e.employeeId}|${e.date}`, e]));
  const key = (a: number, b: string) => `${a}|${b}`;

  const covered = (bp: BrandProcessInput, date: string): number => {
    const coverers = new Set<number>();
    const isBlocked = (empId: number) => input.leaves.some((l) => l.status === "APPROVED" && l.employeeId === empId && l.date === date);
    for (const id of idx.employeesByBP.get(bp.id) ?? []) {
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

  const cells: CoverageCell[] = [];
  for (const bp of input.brandProcesses) {
    for (const date of dates) {
      cells.push({
        date,
        brandProcessId: bp.id,
        required: demand.get(demandKey(bp.id, date)) ?? 0,
        covered: covered(bp, date),
      });
    }
  }
  return cells;
}
