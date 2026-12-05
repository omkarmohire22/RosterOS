# Smart Roster Management System

A scheduling engine with a clean UI on top: 32 employees, 4 pods, 20 brands, configurable
calendars and staffing rules, a deterministic monthly generator, an **independent
validator**, coverage heatmap, five roster views, manual editing with live re-validation,
a change simulator, CSV export, and AI-assisted conflict explanations.

**Core design rule: the generator never judges its own output.** A separate validator
re-checks every constraint from scratch — after generation, after a manual cell edit, and
after any data change. Impossible schedules are never silently produced; every gap is
reported with a severity, a reason, and suggested fixes.

---

## Setup (3 commands)

```bash
npm install
npm run setup      # prisma db push + seed (32 employees, 20 brands, holidays, leaves)
npm run dev        # http://localhost:3000
```

Then open **Dashboard → Generate Roster** (month defaults to the seeded demo month,
December 2026).

Requirements: Node 20+. Tests: `npm test` (Vitest, 15 tests covering the scenarios below).

## Architecture

```
┌──────────────── Next.js 16 UI ────────────────┐
│ Dashboard │ Data CRUD │ Roster grid │ Heatmap │
│ Issues + AI explain │ Change simulator        │
└──────┬──────────────────────────────┬─────────┘
       │ fetch (JSON API routes)      │
       ▼                              ▼
  Prisma + SQLite            /engine (pure TypeScript)
  (pods, employees,            ├─ dates.ts        → month/week math
   brands, rules, leaves)      ├─ demand.ts       → required staff per day
        ▲                      ├─ availability.ts → who can work per day
        │                      ├─ generator.ts    → greedy + repair
        │                      ├─ validator.ts    → ALL constraint checks
        │                      ├─ coverage.ts     → coverage grid
        │                      ├─ suggestions.ts  → float ranking
        │                      └─ engine.test.ts  → 15 tests
        │                              │
        └────── roster-service ────────┘
                (generate → persist → re-validate on every read)
                                │
                                ▼
                     Claude API (explain issues only — never decides)
```

The engine is pure TypeScript with no I/O, so it is unit-testable and completely
decoupled from the UI. The database only stores configuration and roster results.

## Scheduling model

**Hard constraints (violations are ERRORs, publish is blocked):**
- Coverage ≥ minimum on every operating day (`NO_COVERAGE`, `UNDERSTAFFED`)
- No work on approved leave, comp-off, or a holiday for that brand's calendar
  (`LEAVE_CONFLICT`, `CALENDAR_VIOLATION`)
- Exactly 1 designated weekly off per (full) week (`MISSING_WEEKLY_OFF`)
- No double-booking: covering is reserved for float resources (`DOUBLE_BOOKED`)

**Soft constraints (violations are WARNINGs):**
- Preferred weekly-off day (`PREFERENCE_VIOLATED`)
- No more than 6 consecutive working days (`CONSECUTIVE_DAYS`)
- Fair spread of Sunday offs (a tie-breaker in the off-day score)
- Sole-resource brands flagged proactively (`SOLE_RESOURCE_RISK`)

**Algorithm:** build the demand grid (per brand-process per day, honouring calendar type
and weekday overrides) → mark availability (leave, holidays) → order employees most
constrained first → assign one weekly off per week by score (brand-closed days are free,
then preferred day, then pod float capacity — an off is never placed on a day where the
deficit it creates exceeds the pod's float resources) → repair remaining gaps by
assigning same-pod float resources (a float covering a brand covers all of that brand's
processes that day; working a public holiday earns a comp-off credit) or by moving an
off-day → validate everything independently.

**Backup ranking:** same pod → free that day → lowest workload → has covered that process
before → not breaking their own weekly off.

## The five seeded scenarios (by design)

| Brand | Setup | Demonstrates |
|---|---|---|
| GlowSkin | 1 employee, CS+ACC+NDR, 365 days | Sole-resource risk and float cover; leave on Dec 18 → gap → suggested float → apply → cleared |
| UrbanKicks | 3 employees, one process each | Split processes per person |
| FreshBowl | 2 employees, shared CS, `{"SATURDAY":2,"SUNDAY":2}` | Weekend minimum staffing |
| PureHome | 1 employee, Mon–Sat, holidays off | Weekly off lands on the brand-closed Sunday; zero errors |
| NovaWear | 2 employees, CS 365 + ACC Mon–Fri | Two calendars inside one brand |

Plus: an employee on two brands (Sameer Khan: Amberly + Fern & Fields), one handling a
brand while also primary on another (Alok: FreshBowl + Kite Digital), 10 holidays, and a
handful of leaves/comp-offs in December 2026.

## Views, editing, and the change flow

- **Roster grid** with 5 views: company, pod, brand, process, employee (same grid, filter changes)
- **Coverage heatmap**: brand-process × date, `covered/required`, red for gaps, click a
  cell to see the underlying issues
- **Manual edit**: click any cell, change its status or covered brand-process — the
  validator re-runs server-side instantly and the issue list updates
- **Change simulator**: add a leave after generation → before/after error diff →
  suggested fixes with one-click apply (a float covers the brand; the stale working
  entry of the employee on leave is auto-corrected)
- **Publish** is blocked while hard conflicts exist; **CSV export** of the whole month

## Tell Us How You Think — the 8 questions

**1. Why a deterministic engine instead of an AI/solver approach?**
A roster has legal and contractual constraints (leave, weekly offs, coverage). Those must
be *provable*, not "usually right". A greedy + repair heuristic is auditable: every cell
can answer "why is this person off today?" with a rule reference. When the input is
impossible, we say so instead of hallucinating a best-effort plan.

**2. How do you separate hard from soft constraints?**
Hard constraints produce ERRORs and block publishing; soft ones produce WARNINGs that a
human can accept. The split lives in one place (the validator), not scattered through
generator logic, so manual edits get exactly the same treatment.

**3. What happens when a valid roster is impossible?**
The validator reports the gap with the reason (leave, sole resource, weekend minimum) and
ranked suggested fixes (float assignment, off-swap). Nothing is hidden — the dashboard
shows the structural SOLE_RESOURCE_RISK warnings on purpose.

**4. Why is the validator independent of the generator?**
Any system that checks its own work inherits its own blind spots. The validator shares
zero code paths with the generator's assignment logic; it recomputes demand, coverage,
and every rule from raw data. That is also what makes manual editing safe: the same
validator re-runs on whatever a human does to the grid.

**5. How would this scale to thousands of employees and brands?**
The current engine is O(employees × days) per pass and runs a 32-person month in ~70ms;
at 10x it is still interactive. Beyond that, the demand/coverage model maps directly to a
CP-SAT model (Google OR-Tools): hard constraints become literals, soft ones become
weighted terms, and the generator/validator split stays — CP-SAT would replace only the
assignment step. That was deliberately out of scope for four days.

**6. What trade-offs did you make?**
(A) SQLite + Prisma instead of Supabase for local dev — same relational schema, one
datasource line swaps to Postgres; (B) a working-day shift is atomic — no half-days;
(C) a float covers all processes of one brand per day rather than one process — matches
how small brands actually run, and it is what makes the GlowSkin demo solvable; (D)
AI explains conflicts but never decides anything.

**7. What would you build next?**
Partial shifts, an approval workflow (Draft → Pod lead → Published; the status field and
schema are already there), week-level re-optimisation after a change instead of a
full-month regenerate, and history/"what changed" audit trail.

**8. How did you use AI tools while building?**
See the AI usage log below. The rule I set myself: AI never wrote constraint logic
unreviewed — every rule in the validator was hand-checked against the seeded scenarios,
and the tests were written to fail first.

## Assumptions

- A week runs Monday–Sunday; each employee gets exactly **1 designated weekly off** per
  full week (partial weeks at month boundaries are owned by the adjacent month).
- A shift is a full day; no partial shifts.
- Comp-off and sick leave block availability exactly like planned leave.
- Public holidays are off unless the brand-process calendar is `ALWAYS_365`; working
  such a holiday earns a comp-off credit (noted on the roster entry).
- Float employees can cover any brand in their own pod; a float covering a brand covers
  all of that brand's processes that day.
- One employee may handle multiple brands, but their day belongs to their primary brand;
  other assigned brands are covered by them in the same shift (small brands) — the
  entry shows the primary focus.
- Working on leave is a hard ERROR (LEAVE_CONFLICT); the change simulator shows how the
  system surfaces and repairs it.

## AI usage log

| Task | Tool | What I reviewed/changed |
|---|---|---|
| Project scaffold, config | Cursor-style agent | Reviewed every generated file; removed unused deps |
| Engine (demand/availability/generator/validator) | AI pair-programming | Constraints designed by hand first; AI-assisted typing, then I re-derived the off-day scoring, found and fixed the Sunday over-concentration and partial-week bugs via the seeded data |
| Tests | AI + manual | Test *intent* written first (fail on impossible cases, pass with float); assertions reviewed against actual engine output |
| UI pages and API routes | AI | Read Next 16 docs for breaking changes; verified all endpoints end-to-end with curl/PowerShell before committing |

## Deployment

The app runs on Vercel. Because SQLite does not persist on serverless, for production:

1. Create a Supabase project, change `provider = "sqlite"` to `"postgresql"` in
   `prisma/schema.prisma`, and set `DATABASE_URL` to the Supabase connection string.
2. `npx prisma db push && npx tsx prisma/seed.ts` against the Supabase URL.
3. Deploy the repo to Vercel; set `DATABASE_URL` (and optionally
   `ANTHROPIC_API_KEY`) as environment variables.

`npm run build` passes with zero type errors; `npm test` runs 15 tests, all green.
