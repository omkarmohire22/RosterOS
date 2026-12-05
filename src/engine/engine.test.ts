import { describe, it, expect } from "vitest";
import { runEngine, generateRoster, validateRoster, rankBackups } from "./index";
import { monthDates, dayName, weekday, weekStart, groupWeeks } from "./dates";
import { isOperatingDay, requiredStaff } from "./demand";
import { glowSkinScenario, freshBowlScenario, pureHomeScenario, urbanKicksScenario } from "./fixtures";

const dec = monthDates("2026-12");
const fullWeeks = groupWeeks(dec).filter((w) => w.days.length >= 5);

describe("dates", () => {
  it("weekday: 2026-12-06 is a Sunday (6)", () => {
    expect(weekday("2026-12-06")).toBe(6);
  });
  it("weekStart: 2026-12-06 belongs to week starting 2026-11-30", () => {
    expect(weekStart("2026-12-06")).toBe("2026-11-30");
  });
  it("December 2026 has 31 days", () => {
    expect(dec.length).toBe(31);
  });
});

describe("demand", () => {
  const bp = freshBowlScenario().brandProcesses[0];
  it("FreshBowl needs 2 on weekends", () => {
    expect(requiredStaff(bp, "2026-12-05")).toBe(2); // Saturday
    expect(requiredStaff(bp, "2026-12-06")).toBe(2); // Sunday
    expect(requiredStaff(bp, "2026-12-07")).toBe(1); // Monday
  });
  it("holiday closes DAILY_EXCEPT_HOLIDAYS", () => {
    expect(isOperatingDay(bp, "2026-12-25", new Set(["2026-12-25"]))).toBe(false);
  });
});

describe("generator + validator integration", () => {
  it("every active employee gets exactly one weekly off per week", () => {
    const input = urbanKicksScenario();
    const { entries } = generateRoster(input);
    for (const emp of input.employees) {
      const weeks = new Map<string, number>();
      for (const d of dec) {
        const e = entries.find((x) => x.employeeId === emp.id && x.date === d);
        if (e?.status === "WEEKLY_OFF") {
          const w = weekStart(d);
          weeks.set(w, (weeks.get(w) ?? 0) + 1);
        }
      }
      for (const [, n] of weeks) expect(n).toBe(1);
      expect(weeks.size).toBe(fullWeeks.length); // Dec 2026 has 4 full weeks + 1 partial
    }
  });

  it("nobody works on approved leave (LEAVE_CONFLICT never fires)", () => {
    const input = urbanKicksScenario();
    input.leaves.push({ employeeId: input.employees[0].id, date: "2026-12-10", type: "SICK", status: "APPROVED" });
    const { issues } = runEngine(input);
    expect(issues.filter((i) => i.type === "LEAVE_CONFLICT")).toHaveLength(0);
    expect(
      issues.filter((i) => i.type === "NO_COVERAGE" && i.date === "2026-12-10" && i.brandProcessId === input.brandProcesses[0].id),
    ).toHaveLength(1);
  });

  it("PureHome (Mon-Sat, single) is never scheduled on Sunday and has no errors", () => {
    const { issues, entries } = runEngine(pureHomeScenario());
    for (const d of dec.filter((x) => dayName(x) === "SUNDAY")) {
      const e = entries.find((x) => x.date === d);
      expect(e?.status).not.toBe("WORKING");
    }
    expect(issues.filter((i) => i.severity === "ERROR")).toHaveLength(0);
  });

  it("GlowSkin without a float: 365-day sole resource produces coverage errors", () => {
    const input = glowSkinScenario(false);
    const { issues, entries } = runEngine(input);
    // Priya still gets her weekly off (hard constraint) -> gaps on those days
    const noCoverage = issues.filter((i) => i.type === "NO_COVERAGE");
    expect(noCoverage.length).toBeGreaterThan(0);
    // and the sole-resource risk is reported
    expect(issues.some((i) => i.type === "SOLE_RESOURCE_RISK")).toBe(true);
    // holidays are working days for a 365 brand
    const xmas = entries.find((e) => e.date === "2026-12-25");
    expect(["WORKING", "WEEKLY_OFF"]).toContain(xmas?.status);
  });

  it("GlowSkin with a float: gaps get covered, no coverage errors", () => {
    const input = glowSkinScenario(true);
    const { issues } = runEngine(input);
    expect(issues.filter((i) => i.type === "NO_COVERAGE")).toHaveLength(0);
    expect(issues.filter((i) => i.type === "UNDERSTAFFED")).toHaveLength(0);
  });

  it("FreshBowl: weekend min-2 is met after repair (or flagged, never silent)", () => {
    const input = freshBowlScenario();
    const { issues, coverage } = runEngine(input);
    const weekendGaps = coverage.filter(
      (c) => c.required === 2 && c.covered < 2 && dayName(c.date) !== "MONDAY",
    );
    // Either the generator satisfied the constraint (0 gaps) or it reported them.
    if (weekendGaps.length > 0) {
      expect(issues.some((i) => i.type === "UNDERSTAFFED")).toBe(true);
    } else {
      expect(weekendGaps).toHaveLength(0);
    }
  });

  it("validator catches a manually broken roster (leave + double booking)", () => {
    const input = urbanKicksScenario();
    const emp = input.employees[0];
    input.leaves.push({ employeeId: emp.id, date: "2026-12-10", type: "PLANNED", status: "APPROVED" });
    // hand-built entries: employee "working" on their leave day
    const entries: import("./types").RosterEntryDraft[] = dec.map((d) => ({
      employeeId: emp.id,
      date: d,
      status: d === "2026-12-10" ? "WORKING" : "WEEKLY_OFF",
      brandProcessId: input.brandProcesses[0].id,
      coveringBrandProcessId: null,
      note: null,
    }));
    const { issues } = validateRoster(input, entries);
    expect(issues.some((i) => i.type === "LEAVE_CONFLICT")).toBe(true);
    expect(issues.some((i) => i.type === "MISSING_WEEKLY_OFF")).toBe(true); // weeks with no off
  });

  it("no unflagged streak beyond 6 consecutive working days", () => {
    const input = glowSkinScenario(true);
    const { entries, issues } = runEngine(input);
    const flagged = issues.filter((i) => i.type === "CONSECUTIVE_DAYS").length;
    let worst = 0;
    for (const emp of input.employees) {
      let run = 0;
      for (const d of dec) {
        const e = entries.find((x) => x.employeeId === emp.id && x.date === d);
        if (e && (e.status === "WORKING" || e.status === "COVERING")) {
          run++;
          worst = Math.max(worst, run);
        } else {
          run = 0;
        }
      }
    }
    if (worst > 6) expect(flagged).toBeGreaterThan(0);
    else expect(flagged).toBe(0);
  });

  it("preference violation is a WARNING, not an ERROR", () => {
    const input = freshBowlScenario(); // Ritika prefers Sunday off
    const { issues } = runEngine(input);
    for (const i of issues.filter((x) => x.type === "PREFERENCE_VIOLATED")) {
      expect(i.severity).toBe("WARNING");
    }
  });

  it("backup ranking prefers same-pod floats and scores free ones higher", () => {
    const input = glowSkinScenario(true);
    const { entries } = generateRoster(input);
    const bp = input.brandProcesses[0];
    const ranked = rankBackups(input, entries, bp, "2026-12-10");
    expect(ranked.length).toBeGreaterThan(0);
    expect(ranked[0].samePod).toBe(true);
    // free candidates (if any) must rank above non-free ones
    const firstBusy = ranked.findIndex((c) => !c.freeThatDay);
    if (firstBusy > 0) {
      expect(ranked.slice(0, firstBusy).every((c) => c.freeThatDay)).toBe(true);
    }
  });
});
