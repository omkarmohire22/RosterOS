// Manual edit of one roster cell (employees x date), re-validates.
import { NextRequest } from "next/server";
import { editEntry } from "@/lib/roster-service";

export async function PATCH(req: NextRequest) {
  const body = await req.json();
  const { rosterId, employeeId, date, patch } = body as {
    rosterId: number;
    employeeId: number;
    date: string;
    patch: { status?: string; brandProcessId?: number | null; coveringBrandProcessId?: number | null; note?: string | null };
  };
  if (!rosterId || !employeeId || !date) return Response.json({ error: "missing fields" }, { status: 400 });
  const view = await editEntry(rosterId, employeeId, date, patch);
  return Response.json(view);
}
