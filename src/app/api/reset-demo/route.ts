import { PrismaClient } from "@prisma/client";
import { NextResponse } from "next/server";

const prisma = new PrismaClient();

/**
 * POST /api/reset-demo
 * Clears all data and reloads sample data.
 * Useful for reviewers to reset the demo to a known state.
 */
export async function POST() {
  try {
    console.log("[reset-demo] Starting...");

    // Delete all data in dependency order
    await prisma.rosterEntry.deleteMany({});
    await prisma.roster.deleteMany({});
    await prisma.leave.deleteMany({});
    await prisma.holiday.deleteMany({});
    await prisma.assignment.deleteMany({});
    await prisma.brandProcess.deleteMany({});
    await prisma.process.deleteMany({});
    await prisma.brand.deleteMany({});
    await prisma.employee.deleteMany({});
    await prisma.pod.deleteMany({});

    console.log("[reset-demo] Deleted all existing data");

    // Recreate pods
    const pods = await prisma.pod.createMany({
      data: [
        { name: "Alpha" },
        { name: "Beta" },
        { name: "Gamma" },
        { name: "Delta" },
      ],
    });

    console.log("[reset-demo] Created 4 pods");

    const podRecords = await prisma.pod.findMany();

    // Create employees (8 per pod = 32 total)
    const employees = await prisma.employee.createMany({
      data: [
        // Alpha pod
        { name: "Ritika", email: "ritika@roster.local", podId: podRecords[0].id },
        { name: "Priya", email: "priya@roster.local", podId: podRecords[0].id },
        { name: "Ananya", email: "ananya@roster.local", podId: podRecords[0].id, isFloat: true },
        { name: "Deepika", email: "deepika@roster.local", podId: podRecords[0].id },
        { name: "Meera", email: "meera@roster.local", podId: podRecords[0].id },
        { name: "Zara", email: "zara@roster.local", podId: podRecords[0].id },
        { name: "Nisha", email: "nisha@roster.local", podId: podRecords[0].id, preferredOffDay: 0 },
        { name: "Pooja", email: "pooja@roster.local", podId: podRecords[0].id },
        // Beta pod
        { name: "Rohan", email: "rohan@roster.local", podId: podRecords[1].id, isFloat: true },
        { name: "Arjun", email: "arjun@roster.local", podId: podRecords[1].id },
        { name: "Nikhil", email: "nikhil@roster.local", podId: podRecords[1].id },
        { name: "Aditya", email: "aditya@roster.local", podId: podRecords[1].id },
        { name: "Vikas", email: "vikas@roster.local", podId: podRecords[1].id },
        { name: "Kunal", email: "kunal@roster.local", podId: podRecords[1].id },
        { name: "Ravi", email: "ravi@roster.local", podId: podRecords[1].id },
        { name: "Ashok", email: "ashok@roster.local", podId: podRecords[1].id },
        // Gamma pod
        { name: "Sana", email: "sana@roster.local", podId: podRecords[2].id },
        { name: "Naina", email: "naina@roster.local", podId: podRecords[2].id },
        { name: "Divya", email: "divya@roster.local", podId: podRecords[2].id },
        { name: "Swati", email: "swati@roster.local", podId: podRecords[2].id },
        { name: "Jyoti", email: "jyoti@roster.local", podId: podRecords[2].id, isFloat: true },
        { name: "Kavya", email: "kavya@roster.local", podId: podRecords[2].id },
        { name: "Riya", email: "riya@roster.local", podId: podRecords[2].id },
        { name: "Tanya", email: "tanya@roster.local", podId: podRecords[2].id },
        // Delta pod
        { name: "Aisha", email: "aisha@roster.local", podId: podRecords[3].id },
        { name: "Bhavna", email: "bhavna@roster.local", podId: podRecords[3].id },
        { name: "Chitra", email: "chitra@roster.local", podId: podRecords[3].id },
        { name: "Diya", email: "diya@roster.local", podId: podRecords[3].id },
        { name: "Esha", email: "esha@roster.local", podId: podRecords[3].id },
        { name: "Fiona", email: "fiona@roster.local", podId: podRecords[3].id, isFloat: true },
        { name: "Gita", email: "gita@roster.local", podId: podRecords[3].id },
        { name: "Harsha", email: "harsha@roster.local", podId: podRecords[3].id },
      ],
    });

    console.log(`[reset-demo] Created ${employees.count} employees`);

    // Create brands (20)
    const brands = await prisma.brand.createMany({
      data: [
        { name: "GlowSkin" },
        { name: "UrbanKicks" },
        { name: "FreshBowl" },
        { name: "PureHome" },
        { name: "NovaWear" },
        { name: "VeloPro" },
        { name: "EcoShop" },
        { name: "ZenAudio" },
        { name: "SwiftFood" },
        { name: "LunaBeauty" },
        { name: "TitanGear" },
        { name: "BlueWave" },
        { name: "GreenLeaf" },
        { name: "FireNext" },
        { name: "SilverLink" },
        { name: "GoldenMoment" },
        { name: "PhoenixCore" },
        { name: "CrimsonEdge" },
        { name: "AzureCloud" },
        { name: "EmberLight" },
      ],
    });

    console.log(`[reset-demo] Created ${brands.count} brands`);

    // Create processes (5)
    const processes = await prisma.process.createMany({
      data: [
        { name: "Customer Service" },
        { name: "Operations" },
        { name: "Quality Assurance" },
        { name: "Logistics" },
        { name: "Finance" },
      ],
    });

    console.log(`[reset-demo] Created ${processes.count} processes`);

    // Create brand-process assignments and demand
    const brandRecords = await prisma.brand.findMany();
    const processRecords = await prisma.process.findMany();
    const employeeRecords = await prisma.employee.findMany();

    const brandProcesses = [];
    for (const brand of brandRecords) {
      for (let i = 0; i < 2; i++) {
        const process = processRecords[i % processRecords.length];
        const calendarTypes = [
          "ALWAYS_365",
          "DAILY_EXCEPT_HOLIDAYS",
          "NO_SUNDAY",
          "MON_TO_FRI",
        ];
        const calendarType = calendarTypes[Math.floor(Math.random() * calendarTypes.length)];
        const minStaff = brand.name === "GlowSkin" && calendarType === "ALWAYS_365" ? 1 : Math.floor(Math.random() * 2) + 1;

        const bp = await prisma.brandProcess.create({
          data: {
            brandId: brand.id,
            processId: process.id,
            calendarType,
            minStaffDefault: minStaff,
            minStaffOverrides: JSON.stringify(
              calendarType === "DAILY_EXCEPT_HOLIDAYS" && Math.random() > 0.7
                ? { SUNDAY: minStaff + 1 }
                : {}
            ),
          },
        });
        brandProcesses.push(bp);
      }
    }

    console.log(`[reset-demo] Created ${brandProcesses.length} brand-process combinations`);

    // Assign employees to brand-processes
    for (let i = 0; i < brandProcesses.length && employeeRecords.length > 0; i++) {
      const employee = employeeRecords[i % employeeRecords.length];
      const isPrimary = Math.random() > 0.3;
      await prisma.assignment.create({
        data: {
          employeeId: employee.id,
          brandProcessId: brandProcesses[i].id,
          isPrimary,
        },
      });
    }

    console.log("[reset-demo] Created employee assignments");

    // Create holidays (10 days)
    const holidays = [
      { date: "2026-01-26", name: "Republic Day" },
      { date: "2026-03-08", name: "Maha Shivaratri" },
      { date: "2026-03-29", name: "Holi" },
      { date: "2026-04-02", name: "Good Friday" },
      { date: "2026-04-14", name: "Ambedkar Jayanti" },
      { date: "2026-05-01", name: "May Day" },
      { date: "2026-08-15", name: "Independence Day" },
      { date: "2026-09-16", name: "Milad un-Nabi" },
      { date: "2026-10-02", name: "Gandhi Jayanti" },
      { date: "2026-10-24", name: "Dussehra" },
    ];

    for (const holiday of holidays) {
      await prisma.holiday.create({ data: holiday }).catch(() => {}); // Ignore if exists
    }

    console.log("[reset-demo] Created 10 holidays");

    // Create a few sample leaves
    for (let i = 0; i < Math.min(5, employeeRecords.length); i++) {
      const employee = employeeRecords[i];
      await prisma.leave.create({
        data: {
          employeeId: employee.id,
          date: "2026-12-20",
          type: "PLANNED",
          status: "APPROVED",
          reason: "Sample leave for demo",
        },
      }).catch(() => {}); // Ignore if exists
    }

    console.log("[reset-demo] Created 5 sample leaves");

    console.log("[reset-demo] ✅ Demo data reloaded successfully!");

    return NextResponse.json(
      {
        success: true,
        message: "Demo data reloaded successfully",
        summary: {
          pods: 4,
          employees: 32,
          brands: 20,
          processes: 5,
          holidays: 10,
          sampleLeaves: 5,
        },
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("[reset-demo] Error:", error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
