// Loads engine input from the database (server-side only).
import { prisma } from "./prisma";
import { EngineInput, CalendarType } from "@/engine/types";

export async function loadEngineInput(month: string): Promise<EngineInput> {
  const [employees, brandProcesses, assignments, holidays, leaves] = await Promise.all([
    prisma.employee.findMany({ include: { pod: true } }),
    prisma.brandProcess.findMany({ include: { brand: true, process: true } }),
    prisma.assignment.findMany(),
    prisma.holiday.findMany(),
    prisma.leave.findMany({ where: { status: "APPROVED" } }),
  ]);

  return {
    month,
    employees: employees.map((e) => ({
      id: e.id,
      name: e.name,
      podId: e.podId,
      role: e.role,
      isFloat: e.isFloat,
      preferredOffDay: e.preferredOffDay,
      isActive: e.isActive,
    })),
    brandProcesses: brandProcesses.map((bp) => ({
      id: bp.id,
      brandId: bp.brandId,
      processId: bp.processId,
      brandName: bp.brand.name,
      processName: bp.process.name,
      calendarType: bp.calendarType as CalendarType,
      minStaffDefault: bp.minStaffDefault,
      minStaffOverrides: JSON.parse(bp.minStaffOverrides || "{}"),
    })),
    assignments: assignments.map((a) => ({
      employeeId: a.employeeId,
      brandProcessId: a.brandProcessId,
      isPrimary: a.isPrimary,
    })),
    holidays: holidays.map((h) => ({ date: h.date, name: h.name })),
    leaves: leaves.map((l) => ({
      employeeId: l.employeeId,
      date: l.date,
      type: l.type as "PLANNED" | "COMP_OFF" | "SICK",
      status: l.status as "APPROVED" | "PENDING",
    })),
  };
}
