// Backup resource recommendations.
// Ranking: same pod -> free that day -> lowest workload -> has handled
// the process before -> not breaking their own weekly off.

import { EngineInput, RosterEntryDraft, SuggestedFix, BrandProcessInput } from "./types";
import { buildIndexes, buildAvailability } from "./availability";
import { fmtBP } from "./validator";

const key = (empId: number, date: string) => `${empId}|${date}`;

export interface BackupCandidate {
  employeeId: number;
  name: string;
  samePod: boolean;
  freeThatDay: boolean;
  handledBefore: boolean;
  keepsWeeklyOff: boolean;
  workload: number; // working days in the month
  score: number;
}

export function rankBackups(
  input: EngineInput,
  entries: RosterEntryDraft[],
  bp: BrandProcessInput,
  date: string,
): BackupCandidate[] {
  const idx = buildIndexes(input.employees, input.assignments);
  buildAvailability(input.leaves);
  const entryMap = new Map(entries.map((e) => [key(e.employeeId, e.date), e]));
  const assigned = idx.employeesByBP.get(bp.id) ?? [];
  const podId = assigned.length > 0 ? idx.podsByEmployee.get(assigned[0]) ?? null : null;

  // candidates: same-pod floats first, then cross-pod floats, then idle assigned employees
  const pool: number[] = [];
  for (const [p, ids] of idx.floatsByPod) {
    if (podId === null || p === podId) pool.push(...ids);
  }
  if (podId !== null) {
    for (const [p, ids] of idx.floatsByPod) if (p !== podId) pool.push(...ids);
  }

  const workload = (id: number) =>
    entries.filter((e) => e.employeeId === id && (e.status === "WORKING" || e.status === "COVERING")).length;

  const candidates: BackupCandidate[] = [];
  for (const id of pool) {
    const emp = idx.byId.get(id);
    if (!emp || !emp.isActive) continue;
    const e = entryMap.get(key(id, date));
    const freeThatDay = !!e && (e.status === "WORKING" || e.status === "COVERING") && e.coveringBrandProcessId === null;
    const handledBefore = entries.some((x) => x.employeeId === id && x.coveringBrandProcessId === bp.id);
    const keepsWeeklyOff = !e || e.status !== "WEEKLY_OFF";

    let score = 0;
    if (emp.podId === podId) score += 50; // same pod
    if (freeThatDay) score += 30; // free that day
    score += Math.max(0, 20 - workload(id)); // lower workload scores higher
    if (handledBefore) score += 5; // handled this process before
    if (keepsWeeklyOff) score += 10; // not breaking their own weekly off

    candidates.push({
      employeeId: id,
      name: emp.name,
      samePod: emp.podId === podId,
      freeThatDay,
      handledBefore,
      keepsWeeklyOff,
      workload: workload(id),
      score,
    });
  }

  return candidates.sort((a, b) => b.score - a.score);
}

/** Convenience: build the top fixes for a gap (used by the change simulator). */
export function backupFixes(
  input: EngineInput,
  entries: RosterEntryDraft[],
  bp: BrandProcessInput,
  date: string,
  limit = 3,
): SuggestedFix[] {
  return rankBackups(input, entries, bp, date)
    .slice(0, limit)
    .map((c) => ({
      kind: "ASSIGN_FLOAT" as const,
      description: `Assign ${c.name}${c.samePod ? " (same pod)" : " (cross-pod)"} to cover ${fmtBP(bp)} on ${date}.`,
      employeeId: c.employeeId,
      date,
      brandProcessId: bp.id,
    }));
}
