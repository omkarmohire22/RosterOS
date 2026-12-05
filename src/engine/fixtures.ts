// Shared test fixtures: small, explicit scenarios matching the README.
import { EngineInput, BrandProcessInput, EmployeeInput, AssignmentInput } from "./types";

let nextId = 1;
export const id = () => nextId++;

export function employee(name: string, podId: number, extra: Partial<EmployeeInput> = {}): EmployeeInput {
  return {
    id: id(),
    name,
    podId,
    role: "Executive",
    isFloat: false,
    preferredOffDay: null,
    isActive: true,
    ...extra,
  };
}

export function brandProcess(
  brandName: string,
  processName: string,
  extra: Partial<BrandProcessInput> = {},
): BrandProcessInput {
  return {
    id: id(),
    brandId: extra.brandId ?? id(),
    processId: id(),
    brandName,
    processName,
    calendarType: "DAILY_EXCEPT_HOLIDAYS",
    minStaffDefault: 1,
    minStaffOverrides: {},
    ...extra,
  };
}

export function assignment(employeeId: number, brandProcessId: number, isPrimary = true): AssignmentInput {
  return { employeeId, brandProcessId, isPrimary };
}

/**
 * GlowSkin scenario: 1 employee, 3 processes, 365 days, plus a float in the same pod.
 */
export function glowSkinScenario(withFloat: boolean): EngineInput {
  const priya = employee("Priya Sharma", 1, { preferredOffDay: 6 });
  const float1 = employee("Devika Menon", 1, { isFloat: true });
  const employees = withFloat ? [priya, float1] : [priya];
  const brandId = id();
  const cs = brandProcess("GlowSkin", "Customer Support", { brandId, calendarType: "ALWAYS_365" });
  const acc = brandProcess("GlowSkin", "Account Management", { brandId, calendarType: "ALWAYS_365" });
  const ndr = brandProcess("GlowSkin", "NDR", { brandId, calendarType: "ALWAYS_365" });
  return {
    month: "2026-12",
    employees,
    brandProcesses: [cs, acc, ndr],
    assignments: [assignment(priya.id, cs.id), assignment(priya.id, acc.id), assignment(priya.id, ndr.id)],
    holidays: [{ date: "2026-12-25", name: "Christmas" }],
    leaves: [],
  };
}

/** FreshBowl scenario: 2 employees share CS, weekends need 2. */
export function freshBowlScenario(): EngineInput {
  const alok = employee("Alok Mukherjee", 3);
  const ritika = employee("Ritika Jain", 3, { preferredOffDay: 6 });
  const bp = brandProcess("FreshBowl", "Customer Support", {
    minStaffDefault: 1,
    minStaffOverrides: { SATURDAY: 2, SUNDAY: 2 },
  });
  return {
    month: "2026-12",
    employees: [alok, ritika],
    brandProcesses: [bp],
    assignments: [assignment(alok.id, bp.id), assignment(ritika.id, bp.id)],
    holidays: [{ date: "2026-12-25", name: "Christmas" }],
    leaves: [],
  };
}

/** PureHome scenario: single employee, Mon-Sat, holidays off. */
export function pureHomeScenario(): EngineInput {
  const neha = employee("Neha Kapoor", 4, { preferredOffDay: 6 });
  const bp = brandProcess("PureHome", "Customer Support", { calendarType: "NO_SUNDAY" });
  return {
    month: "2026-12",
    employees: [neha],
    brandProcesses: [bp],
    assignments: [assignment(neha.id, bp.id)],
    holidays: [{ date: "2026-12-25", name: "Christmas" }],
    leaves: [],
  };
}

/** UrbanKicks: 3 employees, one process each. */
export function urbanKicksScenario(): EngineInput {
  const rahul = employee("Rahul Verma", 2);
  const ishita = employee("Ishita Bose", 2);
  const karan = employee("Karan Malhotra", 2);
  const brandId = id();
  const cs = brandProcess("UrbanKicks", "Customer Support", { brandId });
  const acc = brandProcess("UrbanKicks", "Account Management", { brandId });
  const ndr = brandProcess("UrbanKicks", "NDR", { brandId });
  return {
    month: "2026-12",
    employees: [rahul, ishita, karan],
    brandProcesses: [cs, acc, ndr],
    assignments: [
      assignment(rahul.id, cs.id),
      assignment(ishita.id, acc.id),
      assignment(karan.id, ndr.id),
    ],
    holidays: [{ date: "2026-12-25", name: "Christmas" }],
    leaves: [],
  };
}
