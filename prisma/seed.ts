/**
 * Seed script: 4 pods, 32 employees, 20 brands, 4 processes,
 * 24 brand-processes, holidays, leaves, preferred-off days.
 *
 * Run with: npx tsx prisma/seed.ts
 */
import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();

// 0 = Monday .. 6 = Sunday (ISO weekday - 1)
const DAYS = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY"];

async function main() {
  // wipe (order matters for FKs)
  await db.rosterEntry.deleteMany();
  await db.roster.deleteMany();
  await db.leave.deleteMany();
  await db.assignment.deleteMany();
  await db.brandProcess.deleteMany();
  await db.brand.deleteMany();
  await db.process.deleteMany();
  await db.employee.deleteMany();
  await db.pod.deleteMany();
  await db.holiday.deleteMany();

  // ---------- Processes ----------
  const [cs, acc, ndr] = await Promise.all([
    db.process.create({ data: { name: "Customer Support" } }),
    db.process.create({ data: { name: "Account Management" } }),
    db.process.create({ data: { name: "New Deliveries & Reporting" } }),
  ]);

  // ---------- Pods ----------
  const [alpha, beta, gamma, delta] = await Promise.all(
    ["Pod Alpha", "Pod Beta", "Pod Gamma", "Pod Delta"].map((name) => db.pod.create({ data: { name } })),
  );

  // ---------- Employees ----------
  // helpers
  const emp = (name: string, email: string, podId: number, extra: Partial<{ role: string; isFloat: boolean; preferredOffDay: number }> = {}) =>
    ({ name, email, podId, role: extra.role ?? "Executive", isFloat: extra.isFloat ?? false, preferredOffDay: extra.preferredOffDay ?? null });

  const employeesToCreate = [
    // Pod Alpha (8) — GlowSkin lives here
    emp("Ananya Rao", "ananya.rao@roster.app", alpha.id, { role: "Team Lead" }), // 1  lead
    emp("Priya Sharma", "priya.sharma@roster.app", alpha.id, { preferredOffDay: 6 }), // 2  GlowSkin sole
    emp("Rohan Mehta", "rohan.mehta@roster.app", alpha.id, { preferredOffDay: 5 }), // 3
    emp("Kavya Iyer", "kavya.iyer@roster.app", alpha.id, { preferredOffDay: 6 }), // 4
    emp("Arjun Nair", "arjun.nair@roster.app", alpha.id), // 5
    emp("Sneha Kulkarni", "sneha.kulkarni@roster.app", alpha.id, { preferredOffDay: 6 }), // 6
    emp("Devika Menon", "devika.menon@roster.app", alpha.id, { role: "Senior Executive", isFloat: true }), // 7  float
    emp("Farhan Ali", "farhan.ali@roster.app", alpha.id, { isFloat: true }), // 8  float

    // Pod Beta (8) — UrbanKicks + NovaWear
    emp("Vikram Joshi", "vikram.joshi@roster.app", beta.id, { role: "Team Lead" }), // 9
    emp("Rahul Verma", "rahul.verma@roster.app", beta.id), // 10 UrbanKicks CS
    emp("Ishita Bose", "ishita.bose@roster.app", beta.id, { preferredOffDay: 5 }), // 11 UrbanKicks ACC
    emp("Karan Malhotra", "karan.malhotra@roster.app", beta.id), // 12 UrbanKicks NDR
    emp("Meera Pillai", "meera.pillai@roster.app", beta.id, { preferredOffDay: 6 }), // 13 NovaWear CS
    emp("Aditya Rane", "aditya.rane@roster.app", beta.id), // 14 NovaWear ACC
    emp("Tanya Sood", "tanya.sood@roster.app", beta.id, { isFloat: true }), // 15 float
    emp("Nikhil Ghosh", "nikhil.ghosh@roster.app", beta.id, { isFloat: true }), // 16 float

    // Pod Gamma (8) — FreshBowl + single brands
    emp("Sunita Deshmukh", "sunita.deshmukh@roster.app", gamma.id, { role: "Team Lead" }), // 17
    emp("Alok Mukherjee", "alok.mukherjee@roster.app", gamma.id), // 18 FreshBowl CS
    emp("Ritika Jain", "ritika.jain@roster.app", gamma.id, { preferredOffDay: 6 }), // 19 FreshBowl CS
    emp("Sameer Khan", "sameer.khan@roster.app", gamma.id), // 20 carries 2 brands (multi-brand employee)
    emp("Pooja Reddy", "pooja.reddy@roster.app", gamma.id, { preferredOffDay: 5 }), // 21
    emp("Vivek Chandra", "vivek.chandra@roster.app", gamma.id), // 22
    emp("Nisha Bansal", "nisha.bansal@roster.app", gamma.id, { isFloat: true }), // 23 float
    emp("Omkar Patil", "omkar.patil@roster.app", gamma.id, { isFloat: true }), // 24 float

    // Pod Delta (8) — PureHome + single brands
    emp("Rajeshwari Iengar", "rajeshwari.iengar@roster.app", delta.id, { role: "Team Lead" }), // 25
    emp("Neha Kapoor", "neha.kapoor@roster.app", delta.id, { preferredOffDay: 6 }), // 26 PureHome sole
    emp("Aman Bhatt", "aman.bhatt@roster.app", delta.id), // 27
    emp("Sara Mathew", "sara.mathew@roster.app", delta.id, { preferredOffDay: 6 }), // 28
    emp("Dinesh Yadav", "dinesh.yadav@roster.app", delta.id), // 29
    emp("Lakshmi Menon", "lakshmi.menon@roster.app", delta.id, { preferredOffDay: 5 }), // 30
    emp("Gaurav Saxena", "gaurav.saxena@roster.app", delta.id, { isFloat: true }), // 31 float
    emp("Zoya Haque", "zoya.haque@roster.app", delta.id, { isFloat: true }), // 32 float
  ];

  const E: { id: number; name: string }[] = [];
  for (const e of employeesToCreate) {
    E.push(await db.employee.create({ data: { ...e, isActive: true } }));
  }
  const byName = (n: string) => E.find((e) => e.name === n)!;

  // ---------- Pod leads ----------
  await db.pod.update({ where: { id: alpha.id }, data: { leadEmployeeId: byName("Ananya Rao").id } });
  await db.pod.update({ where: { id: beta.id }, data: { leadEmployeeId: byName("Vikram Joshi").id } });
  await db.pod.update({ where: { id: gamma.id }, data: { leadEmployeeId: byName("Sunita Deshmukh").id } });
  await db.pod.update({ where: { id: delta.id }, data: { leadEmployeeId: byName("Rajeshwari Iengar").id } });

  // ---------- Brands + brand-processes ----------
  const mkBrand = (name: string) => db.brand.create({ data: { name } });

  const bp = async (
    brandId: number,
    processId: number,
    calendarType: string,
    minStaffDefault = 1,
    minStaffOverrides: Record<string, number> = {},
  ) =>
    db.brandProcess.create({
      data: { brandId, processId, calendarType, minStaffDefault, minStaffOverrides: JSON.stringify(minStaffOverrides) },
    });

  // --- scenario brands (see README section on intentional conflicts) ---
  const glowSkin = await mkBrand("GlowSkin");
  const glowCS = await bp(glowSkin.id, cs.id, "ALWAYS_365");
  const glowACC = await bp(glowSkin.id, acc.id, "ALWAYS_365");
  const glowNDR = await bp(glowSkin.id, ndr.id, "ALWAYS_365");

  const urbanKicks = await mkBrand("UrbanKicks");
  const ukCS = await bp(urbanKicks.id, cs.id, "DAILY_EXCEPT_HOLIDAYS");
  const ukACC = await bp(urbanKicks.id, acc.id, "DAILY_EXCEPT_HOLIDAYS");
  const ukNDR = await bp(urbanKicks.id, ndr.id, "DAILY_EXCEPT_HOLIDAYS");

  const freshBowl = await mkBrand("FreshBowl");
  const fbCS = await bp(freshBowl.id, cs.id, "DAILY_EXCEPT_HOLIDAYS", 1, { SATURDAY: 2, SUNDAY: 2 });

  const pureHome = await mkBrand("PureHome");
  const phCS = await bp(pureHome.id, cs.id, "NO_SUNDAY");

  const novaWear = await mkBrand("NovaWear");
  const nwCS = await bp(novaWear.id, cs.id, "ALWAYS_365");
  const nwACC = await bp(novaWear.id, acc.id, "MON_TO_FRI");

  // --- 15 remaining single-employee brands ---
  type Single = { brand: string; emp: string; processId: number; calendar?: string; primary?: boolean };
  const singles: Single[] = [
    { brand: "Lumen Labs", emp: "Rohan Mehta", processId: cs.id },
    { brand: "Petal Cafe", emp: "Kavya Iyer", processId: acc.id },
    { brand: "Zen Den", emp: "Arjun Nair", processId: ndr.id },
    { brand: "Orbit Gadgets", emp: "Sneha Kulkarni", processId: cs.id, calendar: "ALWAYS_365" },
    { brand: "Maple Fitness", emp: "Meera Pillai", processId: cs.id },
    { brand: "Craftly", emp: "Pooja Reddy", processId: acc.id },
    { brand: "BreezAir", emp: "Vivek Chandra", processId: cs.id, calendar: "NO_SUNDAY" },
    { brand: "Verdant Co", emp: "Aman Bhatt", processId: ndr.id },
    { brand: "Solstice", emp: "Sara Mathew", processId: cs.id },
    { brand: "Nook & Nest", emp: "Dinesh Yadav", processId: acc.id },
    { brand: "Tidal Wear", emp: "Lakshmi Menon", processId: cs.id, calendar: "ALWAYS_365" },
    { brand: "Amberly", emp: "Sameer Khan", processId: cs.id },
    { brand: "Fern & Fields", emp: "Sameer Khan", processId: acc.id, primary: false }, // second brand for Sameer
    { brand: "Kite Digital", emp: "Alok Mukherjee", processId: ndr.id, primary: false }, // second brand for Alok (multi-brand)
    { brand: "Harborly", emp: "Ishita Bose", processId: ndr.id, primary: false },
  ];

  const singleBPs: { id: number; brand: string }[] = [];
  for (const s of singles) {
    const b = await mkBrand(s.brand);
    const p = await bp(b.id, s.processId, s.calendar ?? "DAILY_EXCEPT_HOLIDAYS");
    singleBPs.push({ id: p.id, brand: s.brand });
    await db.assignment.create({
      data: { employeeId: byName(s.emp).id, brandProcessId: p.id, isPrimary: s.primary ?? true },
    });
  }

  // --- scenario assignments ---
  // GlowSkin: sole resource Priya across all three processes
  for (const p of [glowCS, glowACC, glowNDR]) {
    await db.assignment.create({ data: { employeeId: byName("Priya Sharma").id, brandProcessId: p.id, isPrimary: true } });
  }
  // UrbanKicks: one employee per process
  await db.assignment.create({ data: { employeeId: byName("Rahul Verma").id, brandProcessId: ukCS.id, isPrimary: true } });
  await db.assignment.create({ data: { employeeId: byName("Ishita Bose").id, brandProcessId: ukACC.id, isPrimary: true } });
  await db.assignment.create({ data: { employeeId: byName("Karan Malhotra").id, brandProcessId: ukNDR.id, isPrimary: true } });
  // FreshBowl: two employees share CS (weekend min 2)
  await db.assignment.create({ data: { employeeId: byName("Alok Mukherjee").id, brandProcessId: fbCS.id, isPrimary: true } });
  await db.assignment.create({ data: { employeeId: byName("Ritika Jain").id, brandProcessId: fbCS.id, isPrimary: true } });
  // PureHome: sole, Mon-Sat
  await db.assignment.create({ data: { employeeId: byName("Neha Kapoor").id, brandProcessId: phCS.id, isPrimary: true } });
  // NovaWear: 2 employees, CS 365, ACC Mon-Fri
  await db.assignment.create({ data: { employeeId: byName("Meera Pillai").id, brandProcessId: nwCS.id, isPrimary: true } });
  await db.assignment.create({ data: { employeeId: byName("Aditya Rane").id, brandProcessId: nwACC.id, isPrimary: true } });

  // float employees get NO brand assignments — they cover gaps in their pod

  // ---------- Holidays (Dec 2026 – Jan 2027 window + the rest of the year) ----------
  const holidays = [
    { date: "2026-12-25", name: "Christmas" },
    { date: "2026-12-28", name: "Post-Christmas Holiday" },
    { date: "2027-01-01", name: "New Year's Day" },
    { date: "2027-01-14", name: "Makar Sankranti" },
    { date: "2027-01-26", name: "Republic Day" },
    { date: "2027-03-22", name: "Holi" },
    { date: "2027-03-24", name: "Id-ul-Fitr" },
    { date: "2027-05-01", name: "Labour Day" },
    { date: "2027-08-15", name: "Independence Day" },
    { date: "2027-10-02", name: "Gandhi Jayanti" },
  ];
  for (const h of holidays) await db.holiday.create({ data: h });

  // ---------- Leaves (December 2026, the demo month) ----------
  const leaves = [
    { employeeId: byName("Rahul Verma").id, date: "2026-12-10", type: "SICK", reason: "Fever" },
    { employeeId: byName("Kavya Iyer").id, date: "2026-12-08", type: "PLANNED", reason: "Family function" },
    { employeeId: byName("Ritika Jain").id, date: "2026-12-22", type: "PLANNED", reason: "Travel" },
    { employeeId: byName("Neha Kapoor").id, date: "2026-12-15", type: "COMP_OFF", reason: "Worked Diwali week" },
    { employeeId: byName("Arjun Nair").id, date: "2026-12-03", type: "PLANNED", reason: "Personal" },
    { employeeId: byName("Alok Mukherjee").id, date: "2026-12-30", type: "PLANNED", reason: "Year-end break" },
    { employeeId: byName("Aditya Rane").id, date: "2026-12-17", type: "COMP_OFF", reason: "Worked Sunday" },
  ];
  for (const l of leaves) await db.leave.create({ data: { ...l, status: "APPROVED" } });

  console.log("Seed complete:", {
    pods: 4,
    employees: E.length,
    brands: 5 + singles.length,
    brandProcesses: 9 + singleBPs.length,
    holidays: holidays.length,
    leaves: leaves.length,
  });
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
