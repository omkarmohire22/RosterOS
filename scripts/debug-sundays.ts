import { loadEngineInput } from "../src/lib/engine-data";
import { generateRoster } from "../src/engine/index";

async function main() {
  const input = await loadEngineInput("2026-12");
  const { entries, coverage } = generateRoster(input);
  const sundays = ["2026-12-06", "2026-12-13", "2026-12-20", "2026-12-27"];

  for (const s of sundays) {
    console.log("===", s, "===");
    for (const e of entries.filter((x) => x.date === s)) {
      const emp = input.employees.find((x) => x.id === e.employeeId)!;
      const bps = input.brandProcesses.filter((b) =>
        input.assignments.some((a) => a.employeeId === e.employeeId && a.brandProcessId === b.id),
      );
      const floatTag = emp.isFloat ? "FLOAT" : "     ";
      console.log(
        floatTag,
        emp.name.padEnd(18),
        e.status.padEnd(10),
        (e.coveringBrandProcessId ? "covering:" + input.brandProcesses.find((b) => b.id === e.coveringBrandProcessId)?.brandName : "").padEnd(28),
        bps.map((b) => b.brandName).join(","),
      );
    }
  }

  console.log("--- Kite Digital / Alok Dec 5 ---");
  const alok = input.employees.find((e) => e.name === "Alok Mukherjee")!;
  for (const d of ["2026-12-04", "2026-12-05", "2026-12-06"]) {
    const e = entries.find((x) => x.employeeId === alok.id && x.date === d)!;
    console.log(d, e.status, e.note ?? "");
  }
  console.log("coverage Dec5:", coverage.filter((c) => c.date === "2026-12-05" && c.required > 0 && c.covered < c.required));
}

main();
