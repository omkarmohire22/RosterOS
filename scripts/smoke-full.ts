import { loadEngineInput } from "../src/lib/engine-data";
import { runEngine } from "../src/engine/index";

async function main() {
  const input = await loadEngineInput("2026-12");
  const t0 = Date.now();
  const result = runEngine(input);
  const ms = Date.now() - t0;
  const byType = new Map<string, number>();
  for (const i of result.issues) byType.set(i.type, (byType.get(i.type) ?? 0) + 1);
  console.log("month:", result.month);
  console.log("entries:", result.entries.length);
  console.log("issues:", result.issues.length, "in", ms, "ms");
  for (const [t, n] of byType) console.log("  ", t, n);
  console.log("coverage gaps:", result.coverage.filter((c) => c.required > 0 && c.covered < c.required).length);
  const errs = result.issues.filter((i) => i.severity === "ERROR");
  for (const e of errs.slice(0, 15)) console.log("ERROR:", e.date, e.message);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
