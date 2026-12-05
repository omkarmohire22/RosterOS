// CSV export of a month's roster.
import { NextRequest } from "next/server";
import { getRoster } from "@/lib/roster-service";
import { loadEngineInput } from "@/lib/engine-data";
import { monthDates, dayName } from "@/engine/dates";

export async function GET(req: NextRequest) {
  const month = req.nextUrl.searchParams.get("month");
  if (!month) return new Response("month required", { status: 400 });

  const [view, input] = await Promise.all([getRoster(month), loadEngineInput(month)]);
  if (!view.roster) return new Response("No roster for this month", { status: 404 });

  const dates = monthDates(month);
  const employees = input.employees;
  const bpMap = new Map(input.brandProcesses.map((b) => [b.id, b]));

  const esc = (s: string) => `"${s.replace(/"/g, '""')}"`;
  const lines: string[] = [];
  lines.push(["Employee", "Pod", ...dates.map((d) => `${d} (${dayName(d).slice(0, 3)})`)].map(esc).join(","));

  const entryMap = new Map(view.entries.map((e) => [`${e.employeeId}|${e.date}`, e]));
  for (const emp of employees) {
    if (!emp.isActive) continue;
    const row: string[] = [emp.name, `Pod ${emp.podId}`];
    for (const d of dates) {
      const e = entryMap.get(`${emp.id}|${d}`);
      if (!e) row.push("");
      else if (e.status === "WORKING" && e.brandProcessId !== null) {
        const bp = bpMap.get(e.brandProcessId);
        row.push(bp ? `${bp.brandName}/${bp.processName}` : "W");
      } else if (e.status === "COVERING" && e.coveringBrandProcessId !== null) {
        const bp = bpMap.get(e.coveringBrandProcessId);
        row.push(`COVER ${bp?.brandName ?? ""}`);
      } else {
        row.push(e.status);
      }
    }
    lines.push(row.map((x) => esc(x)).join(","));
  }

  return new Response(lines.join("\n"), {
    headers: {
      "Content-Type": "text/csv",
      "Content-Disposition": `attachment; filename="roster-${month}.csv"`,
    },
  });
}
