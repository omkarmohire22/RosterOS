import { runEngine } from "../src/engine/index";
import { glowSkinScenario, pureHomeScenario } from "../src/engine/fixtures";

const r = runEngine(pureHomeScenario());
console.log("--- PureHome errors ---");
for (const i of r.issues.filter((x) => x.severity === "ERROR")) console.log(i.type, i.date, i.message);

const g = runEngine(glowSkinScenario(true));
console.log("--- GlowSkin+float errors ---");
for (const i of g.issues.filter((x) => x.severity === "ERROR")) console.log(i.type, i.date, i.brandProcessId, i.message);
console.log("--- float entries ---");
for (const e of g.entries) {
  if (e.employeeId !== 1) console.log(e.date, e.status, e.coveringBrandProcessId, e.note ?? "");
}
console.log("--- Priya entries ---");
for (const e of g.entries) {
  if (e.employeeId === 1 && (e.status === "WEEKLY_OFF" || e.status === "LEAVE")) console.log(e.date, e.status);
}
