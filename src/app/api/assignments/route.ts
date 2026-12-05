// Assignment CRUD (composite key employeeId+brandProcessId) + bulk data GET.
import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const rows = await prisma.assignment.findMany({
    include: { employee: true, brandProcess: { include: { brand: true, process: true } } },
  });
  return Response.json({ rows });
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const { action, data } = body as {
    action: "create" | "delete";
    data: { employeeId: number; brandProcessId: number; isPrimary?: boolean };
  };
  try {
    if (action === "create") {
      const row = await prisma.assignment.create({ data });
      return Response.json({ row });
    }
    if (action === "delete") {
      await prisma.assignment.delete({
        where: { employeeId_brandProcessId: { employeeId: data.employeeId, brandProcessId: data.brandProcessId } },
      });
      return Response.json({ ok: true });
    }
    return Response.json({ error: "Unknown action" }, { status: 400 });
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 400 });
  }
}
