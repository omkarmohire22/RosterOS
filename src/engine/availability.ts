// Availability: who can work on which dates.

import { EmployeeInput, LeaveInput, AssignmentInput, BrandProcessInput } from "./types";
import { isOperatingDay } from "./demand";

export interface Availability {
  /** employeeId -> set of dates they cannot work (leave, comp-off, sick) */
  blocked: Map<number, Set<string>>;
  /** leave lookup: `${employeeId}|${date}` -> LeaveInput */
  leaveAt: Map<string, LeaveInput>;
}

export function buildAvailability(leaves: LeaveInput[]): Availability {
  const blocked = new Map<number, Set<string>>();
  const leaveAt = new Map<string, LeaveInput>();
  for (const l of leaves) {
    if (l.status !== "APPROVED") continue;
    if (!blocked.has(l.employeeId)) blocked.set(l.employeeId, new Set());
    blocked.get(l.employeeId)!.add(l.date);
    leaveAt.set(`${l.employeeId}|${l.date}`, l);
  }
  return { blocked, leaveAt };
}

export function isOnLeave(a: Availability, employeeId: number, date: string): LeaveInput | null {
  return a.leaveAt.get(`${employeeId}|${date}`) ?? null;
}

export interface EmployeeIndex {
  byId: Map<number, EmployeeInput>;
  /** employeeId -> assigned brand-processes (primary first) */
  assignmentsByEmployee: Map<number, number[]>;
  /** brandProcessId -> assigned employeeIds */
  employeesByBP: Map<number, number[]>;
  /** employeeId -> their (single) podId */
  podsByEmployee: Map<number, number>;
  /** podId -> float employeeIds (unassigned, isFloat) */
  floatsByPod: Map<number, number[]>;
  /** primary brandProcessId per employee (first primary assignment, else first) */
  primaryBPByEmployee: Map<number, number | null>;
}

export function buildIndexes(
  employees: EmployeeInput[],
  assignments: AssignmentInput[],
): EmployeeIndex {
  const byId = new Map(employees.map((e) => [e.id, e]));
  const assignmentsByEmployee = new Map<number, number[]>();
  const employeesByBP = new Map<number, number[]>();
  const primaryBPByEmployee = new Map<number, number | null>();

  for (const e of employees) {
    assignmentsByEmployee.set(e.id, []);
    primaryBPByEmployee.set(e.id, null);
  }

  const primFirst = [...assignments].sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary));
  for (const a of primFirst) {
    assignmentsByEmployee.get(a.employeeId)!.push(a.brandProcessId);
    if (!employeesByBP.has(a.brandProcessId)) employeesByBP.set(a.brandProcessId, []);
    employeesByBP.get(a.brandProcessId)!.push(a.employeeId);
    if (primaryBPByEmployee.get(a.employeeId) === null) {
      primaryBPByEmployee.set(a.employeeId, a.brandProcessId);
    }
  }

  const floatsByPod = new Map<number, number[]>();
  for (const e of employees) {
    if (e.isFloat && (assignmentsByEmployee.get(e.id) ?? []).length === 0) {
      if (!floatsByPod.has(e.podId)) floatsByPod.set(e.podId, []);
      floatsByPod.get(e.podId)!.push(e.id);
    }
  }

  return {
    byId,
    assignmentsByEmployee,
    employeesByBP,
    podsByEmployee: new Map(employees.map((e) => [e.id, e.podId])),
    floatsByPod,
    primaryBPByEmployee,
  };
}

/**
 * For an employee, is the date a "brand holiday": every brand-process
 * they are assigned to is closed (holiday + non-365 calendar).
 * Employees with no assignments (floats) follow the generic holiday calendar.
 */
export function isBrandHolidayFor(
  idx: EmployeeIndex,
  brandProcesses: Map<number, BrandProcessInput>,
  employeeId: number,
  date: string,
  holidayDates: Set<string>,
): boolean {
  if (!holidayDates.has(date)) return false;
  const bps = idx.assignmentsByEmployee.get(employeeId) ?? [];
  if (bps.length === 0) return true; // float: follows public holidays
  for (const bpId of bps) {
    const bp = brandProcesses.get(bpId);
    if (bp && isOperatingDay(bp, date, holidayDates)) return false;
  }
  return true;
}
