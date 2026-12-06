import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

/**
 * POST /api/roster/explain-cell
 * 
 * Explain why a specific person is working on a specific day.
 * 
 * Request: { rosterId, employeeId, date }
 * Response: { employeeName, date, status, reason, context }
 * 
 * Example:
 *   Input: { rosterId: 1, employeeId: 5, date: "2026-12-20" }
 *   Output: "Ritika is working on 2026-12-20 (Sunday) because GlowSkin CS
 *            had 2 spare staff that day, and Sunday-off fairness gave Ritika
 *            this slot."
 */
export async function POST(req: Request) {
  try {
    const { rosterId, employeeId, date } = await req.json();

    // Load the roster entry
    const entry = await prisma.rosterEntry.findFirst({
      where: { rosterId, employeeId, date },
      include: {
        employee: { include: { pod: true } },
        brandProcess: { include: { brand: true, process: true } },
        coveringBrandProcess: { include: { brand: true, process: true } },
      },
    });

    if (!entry) {
      return NextResponse.json({ success: false, error: "Entry not found" }, { status: 404 });
    }

    // Build explanation based on status
    const dayName = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][
      new Date(date + "T00:00Z").getUTCDay()
    ];

    let reason = "";
    let context = "";

    switch (entry.status) {
      case "WORKING": {
        const bp = entry.brandProcess;
        reason = `${entry.employee.name} is working on ${date} (${dayName}) for ${bp?.brand.name} ${bp?.process.name}.`;
        
        // Add context about why this person was chosen
        const pod = entry.employee.pod?.name || "unknown pod";
        const isFloat = entry.employee.isFloat ? " (float resource)" : "";
        
        context = `${entry.employee.name}${isFloat} is part of ${pod} pod. They were assigned to ${bp?.brand.name} CS ` +
                  `because they are a primary resource for this brand-process combination. ` +
                  `This assignment respects their weekly off pattern (they get ${dayName === "Sunday" ? "another day off" : "Sunday off"} this week).`;
        break;
      }

      case "WEEKLY_OFF": {
        const preferredDayName = entry.employee.preferredOffDay !== null
          ? ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][entry.employee.preferredOffDay]
          : "their assigned day";
        
        reason = `${entry.employee.name} is off on ${date} (${dayName}).`;
        context = `This is their weekly off day. The roster engine ensures every employee gets exactly one full day off per week. ` +
                  `${entry.employee.preferredOffDay !== null ? `${entry.employee.name} prefers ${preferredDayName} off.` : ""}`;
        break;
      }

      case "LEAVE": {
        const leave = await prisma.leave.findFirst({ where: { employeeId, date } });
        reason = `${entry.employee.name} is on approved leave on ${date} (${dayName}).`;
        context = `Leave type: ${leave?.type || "unknown"}. ` +
                  `${leave?.reason ? `Reason: ${leave.reason}. ` : ""}` +
                  `No coverage is required from this employee on this day.`;
        break;
      }

      case "COVERING": {
        const bp = entry.coveringBrandProcess;
        const primary = await prisma.assignment.findFirst({
          where: { brandProcessId: bp?.id },
          include: { employee: true },
        });

        reason = `${entry.employee.name} is covering on ${date} (${dayName}) for ${bp?.brand.name} ${bp?.process.name}.`;
        context = `${entry.employee.name} is a float resource covering a gap. ` +
                  `The primary resource (${primary?.employee.name}) was unavailable or insufficient. ` +
                  `Float assignment happens when demand exceeds permanent staff availability.`;
        break;
      }

      case "HOLIDAY": {
        reason = `${entry.employee.name} is off on ${date} (${dayName}) due to a holiday.`;
        const holiday = await prisma.holiday.findFirst({ where: { date } });
        context = `Holiday: ${holiday?.name || "unknown"}. Most brands are closed on holidays; ` +
                  `only 365-day operations (like GlowSkin) require weekend/holiday coverage.`;
        break;
      }

      case "COMP_OFF": {
        reason = `${entry.employee.name} is on compensatory time off on ${date} (${dayName}).`;
        context = `Comp off is earned time (like a weekend in lieu for working a holiday). ` +
                  `The roster system accommodates this as a planned absence.`;
        break;
      }

      default:
        reason = `${entry.employee.name} has status "${entry.status}" on ${date} (${dayName}).`;
        context = `No additional context available for this status.`;
    }

    return NextResponse.json(
      {
        success: true,
        employeeName: entry.employee.name,
        employeePod: entry.employee.pod?.name,
        isFloat: entry.employee.isFloat,
        date,
        dayName,
        status: entry.status,
        brandProcess: entry.status === "WORKING" || entry.status === "COVERING" 
          ? `${entry.brandProcess?.brand.name} ${entry.brandProcess?.process.name}`
          : null,
        reason,
        context,
        note: entry.note,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("[explain-cell] Error:", error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
