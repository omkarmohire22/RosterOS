// Domain types for the scheduling engine.
// The engine is pure: it takes plain data in, returns a roster + issues out.

export type CalendarType =
  | "ALWAYS_365" // 365 days a year, holidays included
  | "DAILY_EXCEPT_HOLIDAYS"
  | "NO_SUNDAY" // Mon-Sat, holidays off
  | "MON_TO_FRI";

export type LeaveKind = "PLANNED" | "COMP_OFF" | "SICK";

export type EntryStatus =
  | "WORKING"
  | "WEEKLY_OFF"
  | "LEAVE"
  | "HOLIDAY"
  | "COMP_OFF"
  | "COVERING";

export type IssueType =
  | "NO_COVERAGE"
  | "UNDERSTAFFED"
  | "LEAVE_CONFLICT"
  | "DOUBLE_BOOKED"
  | "MISSING_WEEKLY_OFF"
  | "PREFERENCE_VIOLATED"
  | "CONSECUTIVE_DAYS"
  | "SOLE_RESOURCE_RISK"
  | "CALENDAR_VIOLATION";

export type Severity = "ERROR" | "WARNING";

export interface EmployeeInput {
  id: number;
  name: string;
  podId: number;
  role: string;
  isFloat: boolean;
  preferredOffDay: number | null; // 0=Mon .. 6=Sun
  isActive: boolean;
}

export interface BrandProcessInput {
  id: number;
  brandId: number;
  processId: number;
  brandName: string;
  processName: string;
  calendarType: CalendarType;
  minStaffDefault: number;
  minStaffOverrides: Record<string, number>; // e.g. { SUNDAY: 2 }
}

export interface AssignmentInput {
  employeeId: number;
  brandProcessId: number;
  isPrimary: boolean;
}

export interface LeaveInput {
  employeeId: number;
  date: string; // YYYY-MM-DD
  type: LeaveKind;
  status: "APPROVED" | "PENDING";
}

export interface HolidayInput {
  date: string;
  name: string;
}

export interface EngineInput {
  month: string; // "YYYY-MM"
  employees: EmployeeInput[];
  brandProcesses: BrandProcessInput[];
  assignments: AssignmentInput[];
  holidays: HolidayInput[];
  leaves: LeaveInput[]; // only APPROVED leaves are blocking
}

/** One cell of the roster: employee × date. */
export interface RosterEntryDraft {
  employeeId: number;
  date: string;
  status: EntryStatus;
  /** primary brand-process worked (the brand's first assigned process) */
  brandProcessId: number | null;
  /** set when a float covers a specific brand-process */
  coveringBrandProcessId: number | null;
  note: string | null;
}

export interface SuggestedFix {
  kind: "ASSIGN_FLOAT" | "MOVE_WEEKLY_OFF" | "SWAP_OFF" | "MANUAL_EDIT";
  description: string;
  employeeId?: number;
  date?: string;
  brandProcessId?: number;
}

export interface Issue {
  type: IssueType;
  severity: Severity;
  date: string | null;
  employeeId: number | null;
  brandProcessId: number | null;
  message: string;
  suggestedFixes: SuggestedFix[];
}

export interface CoverageCell {
  date: string;
  brandProcessId: number;
  required: number;
  covered: number;
}

export interface GenerationResult {
  month: string;
  entries: RosterEntryDraft[];
  issues: Issue[];
  coverage: CoverageCell[];
}
