// Engine entry point: generate + validate in one call.
import { EngineInput, GenerationResult } from "./types";
import { generateRoster } from "./generator";
import { validateRoster } from "./validator";

export * from "./types";
export * from "./dates";
export { isOperatingDay, requiredStaff, buildDemand } from "./demand";
export { buildAvailability, buildIndexes } from "./availability";
export { generateRoster } from "./generator";
export { validateRoster, fmtBP } from "./validator";
export { rankBackups, backupFixes } from "./suggestions";
export { computeCoverage } from "./coverage";

/** Full pipeline: generate the month, then validate it independently. */
export function runEngine(input: EngineInput): GenerationResult {
  const { entries, coverage } = generateRoster(input);
  const { issues } = validateRoster(input, entries);
  return { month: input.month, entries, issues, coverage };
}

/** Re-validate after a manual edit — same validator, no generator trust. */
export function revalidate(input: EngineInput, entries: import("./types").RosterEntryDraft[]) {
  return validateRoster(input, entries);
}
