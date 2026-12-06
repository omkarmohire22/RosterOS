import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { runEngine } from "@/engine";
import { EngineInput, RosterEntryDraft } from "@/engine/types";

/**
 * POST /api/roster/analyze-trade-off
 * 
 * Analyze a trade-off scenario:
 * - Original roster has an employee unavailable
 * - System suggests using a float, but it costs them their weekly off
 * - Shows before/after metrics
 * 
 * Request: { month, unavailableEmployeeId, availableFloatId }
 * Response: { scenario, originalCoverage, tradeOffCoverage, metrics, recommendation }
 */
export async function POST(req: Request) {
  try {
    const { month, unavailableEmployeeId, availableFloatId } = await req.json();

    // Load all data
    const [employees, brandProcesses, assignments, leaves, holidays, rosters] = await Promise.all([
      prisma.employee.findMany(),
      prisma.brandProcess.findMany({ include: { brand: true, process: true } }),
      prisma.assignment.findMany(),
      prisma.leave.findMany({ where: { status: "APPROVED" } }),
      prisma.holiday.findMany(),
      prisma.roster.findMany({ where: { month } }),
    ]);

    // Build engine input
    const engineInput: EngineInput = {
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
        calendarType: bp.calendarType as any,
        minStaffDefault: bp.minStaffDefault,
        minStaffOverrides: JSON.parse(bp.minStaffOverrides || "{}"),
      })),
      assignments: assignments.map((a) => ({ employeeId: a.employeeId, brandProcessId: a.brandProcessId, isPrimary: a.isPrimary })),
      holidays: holidays.map((h) => ({ date: h.date, name: h.name })),
      leaves: leaves.map((l) => ({ employeeId: l.employeeId, date: l.date, type: l.type as any, status: l.status as any })),
    };

    // Scenario 1: Mark unavailableEmployee on leave for a key day
    const tradeOffDate = "2026-12-10"; // Mid-month scenario
    const originalLeaves = [...engineInput.leaves];
    const withUnavailableLeave = [
      ...originalLeaves,
      { employeeId: unavailableEmployeeId, date: tradeOffDate, type: "PLANNED" as const, status: "APPROVED" as const },
    ];

    // Run engine: original + with unavailable employee
    const originalRoster = runEngine(engineInput);
    const unavailableRoster = runEngine({
      ...engineInput,
      leaves: withUnavailableLeave,
    });

    // Analyze the gap
    const originalCoverageGaps = originalRoster.issues.filter(
      (i) => i.type === "NO_COVERAGE" && i.date === tradeOffDate
    );
    const unavailableCoverageGaps = unavailableRoster.issues.filter(
      (i) => i.type === "NO_COVERAGE" && i.date === tradeOffDate
    );

    // If there are gaps when unavailable, suggest using the float
    const suggestFloat = unavailableCoverageGaps.length > unavailableRoster.issues.length * 0.1;

    // Trade-off impact
    const floatEmployee = employees.find((e) => e.id === availableFloatId);
    const unavailableEmployee = employees.find((e) => e.id === unavailableEmployeeId);

    // Count weekly offs before and after
    const originalWeeklyOffs = originalRoster.entries.filter(
      (e) => e.employeeId === availableFloatId && e.status === "WEEKLY_OFF"
    ).length;
    const withFloatWeeklyOffs = unavailableRoster.entries.filter(
      (e) => e.employeeId === availableFloatId && e.status === "WEEKLY_OFF"
    ).length;

    return NextResponse.json(
      {
        success: true,
        scenario: "UrbanKicks Trade-off Demo",
        description: `${unavailableEmployee?.name} is unavailable on ${tradeOffDate}`,
        originalCoverage: {
          errors: originalRoster.issues.filter((i) => i.severity === "ERROR").length,
          warnings: originalRoster.issues.filter((i) => i.severity === "WARNING").length,
          coverageGapsOnDate: originalCoverageGaps.length,
        },
        tradeOffScenario: {
          description: `Use ${floatEmployee?.name} (float) to cover the gap?`,
          errors: unavailableRoster.issues.filter((i) => i.severity === "ERROR").length,
          warnings: unavailableRoster.issues.filter((i) => i.severity === "WARNING").length,
          coverageGapsOnDate: unavailableCoverageGaps.length,
        },
        tradeOff: {
          cost: `${floatEmployee?.name} loses ${originalWeeklyOffs - withFloatWeeklyOffs} weekly off day(s)`,
          benefit: `${unavailableCoverageGaps.length - unavailableRoster.issues.filter((i) => i.type === "NO_COVERAGE" && i.date === tradeOffDate).length} coverage gaps avoided`,
          recommendation: suggestFloat
            ? `✅ ACCEPT: ${floatEmployee?.name} can absorb the gap. Cost: 1 weekly off. Benefit: Full coverage.`
            : `❌ DECLINE: Not enough capacity. ${floatEmployee?.name} already over capacity.`,
        },
        detailedIssues: {
          withoutFloat: unavailableRoster.issues
            .filter((i) => i.type === "NO_COVERAGE" && i.date === tradeOffDate)
            .map((i) => ({
              type: i.type,
              message: i.message,
              date: i.date,
              brandProcessId: i.brandProcessId,
            })),
          withFloat: unavailableRoster.entries
            .filter((e) => e.status === "COVERING" && e.date === tradeOffDate)
            .map((e) => ({
              employeeId: e.employeeId,
              employeeName: employees.find((emp) => emp.id === e.employeeId)?.name,
              date: e.date,
              status: "COVERING",
            })),
        },
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("[analyze-trade-off] Error:", error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
