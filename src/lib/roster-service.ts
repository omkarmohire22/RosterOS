// Server-side roster orchestration: generate, persist, re-validate on read,
// apply manual edits and fixes.

import { prisma } from "./prisma";
import { loadEngineInput } from "./engine-data";
import { runEngine, computeCoverage, revalidate } from "@/engine/index";
import { RosterEntryDraft, Issue } from "@/engine/types";

function draftToData(e: RosterEntryDraft) {
  return {
    employeeId: e.employeeId,
    date: e.date,
    status: e.status,
    brandProcessId: e.brandProcessId,
    coveringBrandProcessId: e.coveringBrandProcessId,
    note: e.note,
  };
}

async function latestRoster(month: string) {
  return prisma.roster.findFirst({ where: { month }, orderBy: { version: "desc" } });
}

/** Generate (or regenerate) the roster for a month. */
export async function generateAndSave(month: string) {
  const input = await loadEngineInput(month);
  const result = runEngine(input);

  const prev = await latestRoster(month);
  const version = (prev?.version ?? 0) + 1;

  await prisma.rosterEntry.deleteMany({ where: { roster: { month } } });
  await prisma.roster.deleteMany({ where: { month } });

  const roster = await prisma.roster.create({
    data: { month, status: "DRAFT", version },
  });

  // insert entries in chunks
  const rows = result.entries.map((e) => ({ ...draftToData(e), rosterId: roster.id }));
  for (let i = 0; i < rows.length; i += 500) {
    await prisma.rosterEntry.createMany({ data: rows.slice(i, i + 500) });
  }

  return getRoster(month);
}

export interface RosterView {
  roster: { id: number; month: string; status: string; version: number } | null;
  entries: RosterEntryDraft[];
  issues: Issue[];
  coverage: ReturnType<typeof computeCoverage>;
}

/** Load the stored roster for a month and re-validate it from scratch. */
export async function getRoster(month: string): Promise<RosterView> {
  const input = await loadEngineInput(month);
  const roster = await latestRoster(month);
  if (!roster) return { roster: null, entries: [], issues: [], coverage: computeCoverage(input, []) };

  const rows = await prisma.rosterEntry.findMany({ where: { rosterId: roster.id } });
  const entries: RosterEntryDraft[] = rows.map((r) => ({
    employeeId: r.employeeId,
    date: r.date,
    status: r.status as RosterEntryDraft["status"],
    brandProcessId: r.brandProcessId,
    coveringBrandProcessId: r.coveringBrandProcessId,
    note: r.note,
  }));

  const { issues } = revalidate(input, entries);
  return {
    roster: { id: roster.id, month: roster.month, status: roster.status, version: roster.version },
    entries,
    issues,
    coverage: computeCoverage(input, entries),
  };
}

/** Manual edit of one cell; returns the re-validated view. */
export async function editEntry(
  rosterId: number,
  employeeId: number,
  date: string,
  patch: { status?: string; brandProcessId?: number | null; coveringBrandProcessId?: number | null; note?: string | null },
) {
  const existing = await prisma.rosterEntry.findFirst({ where: { rosterId, employeeId, date } });
  if (existing) {
    await prisma.rosterEntry.update({
      where: { id: existing.id },
      data: patch,
    });
  } else {
    await prisma.rosterEntry.create({
      data: { rosterId, employeeId, date, status: patch.status ?? "WORKING", ...patch },
    });
  }
  const roster = await prisma.roster.findUnique({ where: { id: rosterId } });
  return getRoster(roster!.month);
}

/** Apply a suggested fix: assign a float to cover a brand-process on a date. */
export async function applyFloatFix(
  rosterId: number,
  employeeId: number,
  date: string,
  brandProcessId: number,
) {
  // if the gap came from a leave, correct the blocked employee's stale
  // WORKING entry at the same time
  const leave = await prisma.leave.findFirst({ where: { date, status: "APPROVED" } });
  if (leave && leave.employeeId !== employeeId) {
    const stale = await prisma.rosterEntry.findFirst({
      where: { rosterId, employeeId: leave.employeeId, date, status: "WORKING" },
    });
    if (stale) {
      await prisma.rosterEntry.update({
        where: { id: stale.id },
        data: { status: leave.type === "COMP_OFF" ? "COMP_OFF" : "LEAVE", brandProcessId: null, note: "auto-corrected: on approved leave" },
      });
    }
  }

  return editEntry(rosterId, employeeId, date, {
    status: "COVERING",
    coveringBrandProcessId: brandProcessId,
    brandProcessId: null,
    note: "Manual float cover (applied from issue suggestion)",
  });
}

export async function setPublished(month: string, status: "DRAFT" | "PUBLISHED") {
  const roster = await latestRoster(month);
  if (!roster) return null;
  return prisma.roster.update({ where: { id: roster.id }, data: { status } });
}
