// Roster: GET the latest stored roster for a month (re-validated),
// or POST to (re)generate it.
import { NextRequest } from "next/server";
import { getRoster, generateAndSave, setPublished } from "@/lib/roster-service";

export async function GET(req: NextRequest) {
  const month = req.nextUrl.searchParams.get("month");
  if (!month) return Response.json({ error: "month required" }, { status: 400 });
  const view = await getRoster(month);
  return Response.json(view);
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const month = body.month as string;
  if (!/^\d{4}-\d{2}$/.test(month)) return Response.json({ error: "invalid month" }, { status: 400 });
  const view = await generateAndSave(month);
  return Response.json(view);
}

export async function PATCH(req: NextRequest) {
  // publish / unpublish
  const body = await req.json();
  const { month, status } = body as { month: string; status: "DRAFT" | "PUBLISHED" };
  const row = await setPublished(month, status);
  return Response.json({ row });
}
