// Generic CRUD for all base entities.
// POST { action: "create" | "update" | "delete", data, id }
import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";

type Delegate = keyof typeof prisma & string;

const ENTITIES: Record<string, { delegate: Delegate; numericId?: boolean; uniqueField?: string }> = {
  employees: { delegate: "employee", numericId: true, uniqueField: "id" },
  pods: { delegate: "pod", numericId: true },
  brands: { delegate: "brand", numericId: true },
  processes: { delegate: "process", numericId: true },
  brandProcesses: { delegate: "brandProcess", numericId: true },
  holidays: { delegate: "holiday", uniqueField: "date" },
  leaves: { delegate: "leave", numericId: true },
};

export async function GET(_req: NextRequest, { params }: { params: Promise<{ entity: string }> }) {
  const { entity } = await params;
  const cfg = ENTITIES[entity];
  if (!cfg) return Response.json({ error: "Unknown entity" }, { status: 404 });
  // @ts-expect-error dynamic delegate access (types differ per entity)
  const rows = await (prisma as Record<string, () => Promise<unknown>>)[cfg.delegate]();
  return Response.json({ rows: Array.isArray(rows) ? rows : [] });
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ entity: string }> }) {
  const { entity } = await params;
  const cfg = ENTITIES[entity];
  if (!cfg) return Response.json({ error: "Unknown entity" }, { status: 404 });

  const body = await req.json();
  const { action, data, id } = body as { action: string; data?: unknown; id?: number | string };
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const table = (prisma as any)[cfg.delegate];

  try {
    if (action === "create") {
      const row = await table.create({ data });
      return Response.json({ row });
    }
    if (action === "update") {
      const where = typeof id === "number" ? { id } : { [cfg.uniqueField ?? "id"]: id };
      const row = await table.update({ where, data });
      return Response.json({ row });
    }
    if (action === "delete") {
      const where = typeof id === "number" ? { id } : { [cfg.uniqueField ?? "id"]: id };
      await table.delete({ where });
      return Response.json({ ok: true });
    }
    return Response.json({ error: "Unknown action" }, { status: 400 });
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 400 });
  }
}
