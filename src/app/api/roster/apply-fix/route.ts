// Apply a suggested fix (float assignment) to an issue.
import { NextRequest } from "next/server";
import { applyFloatFix } from "@/lib/roster-service";

export async function POST(req: NextRequest) {
  const body = await req.json();
  const { rosterId, employeeId, date, brandProcessId } = body as {
    rosterId: number;
    employeeId: number;
    date: string;
    brandProcessId: number;
  };
  if (!rosterId || !employeeId || !date || !brandProcessId) {
    return Response.json({ error: "missing fields" }, { status: 400 });
  }
  const view = await applyFloatFix(rosterId, employeeId, date, brandProcessId);
  return Response.json(view);
}
