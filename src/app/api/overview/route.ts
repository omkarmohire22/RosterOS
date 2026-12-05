// One call that loads everything the UI needs for data management.
import { prisma } from "@/lib/prisma";

export async function GET() {
  const [pods, employees, brands, processes, brandProcesses, assignments, holidays, leaves] =
    await Promise.all([
      prisma.pod.findMany({ orderBy: { id: "asc" } }),
      prisma.employee.findMany({ include: { pod: true, leadsPod: true }, orderBy: { id: "asc" } }),
      prisma.brand.findMany({ orderBy: { id: "asc" } }),
      prisma.process.findMany({ orderBy: { id: "asc" } }),
      prisma.brandProcess.findMany({ include: { brand: true, process: true }, orderBy: { id: "asc" } }),
      prisma.assignment.findMany(),
      prisma.holiday.findMany({ orderBy: { date: "asc" } }),
      prisma.leave.findMany({ include: { employee: true }, orderBy: { date: "asc" } }),
    ]);
  return Response.json({
    pods,
    employees,
    brands,
    processes,
    brandProcesses,
    assignments,
    holidays,
    leaves,
  });
}
