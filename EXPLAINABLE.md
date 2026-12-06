# RosterOS: Feature-by-Feature Explanation & Technical Deep-Dive

> This document explains every feature, tab, module, and technical concept in RosterOS with Q&A format.

---

## Table of Contents
1. [UI Features & Tabs](#ui-features--tabs)
2. [Core Engine Modules](#core-engine-modules)
3. [Constraint System](#constraint-system)
4. [Data Flow](#data-flow)
5. [Technical Q&A](#technical-qa)

---

## UI Features & Tabs

### Dashboard (`/`)

#### What is it?
The landing page showing system overview: KPI cards, recent issues, and action buttons to generate or simulate.

#### Features
- **Hero section**: Brief intro + key stats
- **KPI cards (Stat component)**:
  - Total Employees
  - Active Pods
  - Brands Covered
  - Open Issues
- **Top Issues Panel**: 3–5 most recent violations
- **Quick Actions**: 
  - Generate Roster button
  - Simulate Trade-Off button

#### Why designed this way?
- **Dashboard first**: Users see impact at a glance
- **Call-to-action buttons**: Quick access to core workflows
- **Issues bubble up**: Reviewers immediately see problems

#### How to test?
1. Navigate to `/`
2. Click "Generate" → roster generates → KPI updates
3. Issues panel updates to show violations

---

### Roster Page (`/roster`)

#### What is it?
Three-tab interface for viewing and editing a generated roster.

#### Tab 1: Grid
**What:** Spreadsheet-style table (employees × days) with color-coded cells.

**Cell Colors:**
- 🟢 **Green (WORKING)**: Employee assigned to a brand-process
- 🔵 **Blue (WEEKLY_OFF)**: Scheduled day off
- 🟡 **Yellow (LEAVE)**: On approved leave
- ⚫ **Gray (HOLIDAY)**: Public holiday
- 🔶 **Orange (COVERING)**: Float covering another brand

**Interactions:**
- **Click cell** → Opens editor sheet (dropdown to change status, select brand-process)
- **Right-click cell** → Shows explanation (why is this person assigned here? what constraints? what alternatives?)
- **Keyboard** → Arrow keys navigate, Enter to edit

**How to use:**
1. Navigate to `/roster`
2. Click on any cell
3. Sheet panel opens (right side)
4. Dropdown shows options: WORKING, WEEKLY_OFF, LEAVE, HOLIDAY, COVERING
5. Select brand-process (if WORKING or COVERING)
6. Changes auto-save
7. Issues panel updates

**Why this design?**
- **Spreadsheet familiar**: Most users know Excel/Sheets
- **Visual scanning**: Colors make patterns obvious
- **Right-click explanations**: Fast learning without leaving grid
- **Auto-save**: No "save" button needed; all changes persisted to DB

---

#### Tab 2: Heatmap
**What:** Coverage matrix (brands × days) showing how many people are assigned vs required.

**Visualization:**
- Rows: Brand-Process combinations (e.g., "GlowSkin/Skincare")
- Columns: Days of month
- Cell values: "2/2" (2 assigned, 2 required)
- Cell colors:
  - 🟢 Green: Demand met
  - 🔴 Red: Shortfall (error)
  - 🟡 Yellow: At min (warning)

**Interactions:**
- **Click cell** → Drawer shows details:
  - Who is assigned?
  - Who is covering?
  - What is the demand rule? (ALWAYS_365, NO_SUNDAY, etc.)
  - What leaves/holidays affect this date?
- **Sort/filter** (future): By brand, pod, demand type

**Why this view?**
- **Demand-centric**: See coverage from business angle
- **Red flags**: Shortfalls stand out immediately
- **Root cause**: Drawer explains the "why" behind gaps

**How to test:**
1. Navigate to Heatmap tab
2. Click on a cell with demand
3. Drawer shows details
4. See brand, process, demand rule, assigned staff

---

#### Tab 3: Issues
**What:** List of all validation violations (errors + warnings) with suggested fixes.

**Issue Structure:**
```
[ERROR] NO_COVERAGE
GlowSkin/Skincare: Only 1/2 assigned on 2026-12-15
Suggested fixes:
  → Assign Ritika (Lead, same pod)
  → Assign Priya (Float)
  → Swap with [date] (if applicable)
```

**Interactions:**
- **Click issue** → Expands details:
  - Who is currently assigned?
  - Who else is available?
  - What constraint is violated?
  - Explanation (template or AI-generated)
- **Click "Apply Fix"** → Applies suggestion, re-validates
- **Filter by severity**: Errors (must fix) vs Warnings (optional)

**Workflow:**
1. Issues tab shows violations
2. Click "Apply Fix" on any issue
3. Roster updates
4. Issues list refreshes
5. Error count decreases
6. When errors = 0, "Publish" button enabled

**Why separate tab?**
- **Violation-centric**: Users focused on fixing problems
- **Prioritized by severity**: Errors block publish; warnings don't
- **One-click fixes**: Users don't need to understand engine logic
- **Transparent**: Suggested fixes are explainable (not magical)

**How to test:**
1. Generate a roster (some violations expected)
2. Navigate to Issues tab
3. See list of errors/warnings
4. Click "Apply Fix"
5. Confirm roster updates and error count decreases

---

### Data Page (`/data`)

#### What is it?
CRUD interface for master data: employees, pods, brands, processes, holidays, leaves.

#### Features (Tabs)
1. **Employees**: List all, add new, edit role/pod/float status
2. **Pods**: List, add new, assign leader
3. **Brands**: List, add new
4. **Processes**: List, add new
5. **Holidays**: List, add holiday
6. **Leaves**: List approved/pending, approve/reject

#### Interactions (All tabs similar)
- **View table**: Click any row to expand details
- **Add row**: Click "+" button, sheet panel opens with form
- **Edit**: Click cell, inline edit or sheet panel
- **Delete**: Swipe left (mobile) or click delete icon
- **Filter**: Search bar filters by name

#### Data Constraints
- **Employee.podId**: Must exist (foreign key)
- **Brand.name**: Unique
- **Leave.date**: Unique per employee
- **BrandProcess**: Unique (brandId + processId)

**Why separated?**
- **Master data management**: Separate from scheduling
- **Admin interface**: Non-reviewers manage master data
- **Auditability**: Changes logged & timestamped
- **Data quality**: Validations prevent orphaned records

**How to test:**
1. Navigate to Data tab
2. Click Employees
3. Click "+" to add employee
4. Fill form (name, pod, role, float status, preferred off-day)
5. Save
6. See in table

---

### Changes Page (`/changes`)

#### What is it?
Scenario simulator showing impact of changes (trade-off analysis).

#### Example: UrbanKicks Scenario
**Scenario:** "What if we lose Ritika (Lead) for the UrbanKicks account?"

**Impact Analysis:**
- **Coverage**: UrbanKicks/Retail loses 1 person → creates gap on weekdays
- **Floats available**: Check which floats can cover UrbanKicks
- **Cost**: How many extra hours? How many conflicts?
- **Recommendation**: "Hire 1 FTE or add float coverage"

**Interactions:**
- **Select scenario** → Dropdown lists pre-configured changes
- **View impact**:
  - Red flags show new gaps
  - Yellow flags show strained coverage
  - Green flags show no impact
- **Apply scenario** → Generates roster WITH the change
- **Compare**: Side-by-side before/after

**Why this feature?**
- **Business impact**: Show ROI of hiring/training floats
- **What-if planning**: Test changes before implementation
- **Data-driven**: Decisions backed by actual numbers

**How to test:**
1. Navigate to Changes tab
2. Click "UrbanKicks" scenario
3. See coverage impact (shows what breaks)
4. See suggested fix (add float, etc.)

---

## Core Engine Modules

### Module 1: `engine/generator.ts`
**Purpose:** Generate a complete roster for a month.

**Input:**
- `month: string` (e.g., "2026-12")
- Employees, brands, processes, assignments, leaves, holidays

**Output:**
- RosterEntry[] (1 per employee per day)
- Coverage metrics per brand-process per day

**Algorithm (Greedy):**
```
1. For each day D in month:
     For each brand-process BP:
       demand = calculateDemand(BP, D)
       assigned = 0
       
       For each employee E (sorted by pod + float status):
         if E.isAvailable(D) and E.isAssigned(BP):
           Assign E to BP on D
           assigned++
       
       if assigned < demand:
         Try floats from other pods
         Still need? Mark for repair

2. For remaining gaps:
   Run repair logic (try swaps, leaves, etc.)
```

**Key Design:**
- **Deterministic**: Same input → same output
- **Greedy**: Fast (500ms) but not optimal
- **Separates assignment from validation**: Generator doesn't check constraints; validator does

**Tests:**
- ✓ Every active employee gets exactly 1 weekly off per week
- ✓ GlowSkin (1 permanent + 1 float) achieves 365-day coverage
- ✓ No unflagged conflicts

---

### Module 2: `engine/validator.ts`
**Purpose:** Check a roster against all constraints.

**Input:**
- Roster (complete with entries)
- Master data (employees, brands, processes, leaves, holidays)

**Output:**
- Issue[] (each with type, severity, employeeId, date, message)

**Constraints Checked (10+):**

1. **WEEKLY_OFF_PER_WEEK**
   - What: Every employee has exactly 1 off-day per week
   - Severity: ERROR
   - Fix: Swap with another day or leave

2. **LEAVE_CONFLICT**
   - What: No one assigned to work on approved leave
   - Severity: ERROR
   - Fix: Assign someone else or remove assignment

3. **NO_COVERAGE**
   - What: All brand-processes meet minimum staff
   - Severity: ERROR
   - Fix: Assign float or move someone

4. **CONSECUTIVE_DAYS**
   - What: No one works >6 days straight (health/safety)
   - Severity: WARNING
   - Fix: Insert off-day if possible

5. **PREFERENCE_VIOLATED**
   - What: Preferred off-day honored if possible
   - Severity: WARNING
   - Fix: Rearrange if no hard conflicts

6. **DOUBLE_BOOKING**
   - What: No employee assigned to 2 brands on same day
   - Severity: ERROR
   - Fix: Remove one assignment

7. **MISSING_WEEKLY_OFF**
   - What: Every week has 1 off-day per employee
   - Severity: ERROR
   - Fix: Ensure weekend or preferred day is off

8–10. **Pod/Float/Calendar-specific checks**

**Key Design:**
- **Independent**: Doesn't call generator; only checks data
- **Composable**: Each check is a separate function
- **Clear messages**: Each violation explains what's wrong + suggests fix

**Tests:**
- ✓ Detects LEAVE_CONFLICT (manual broken roster)
- ✓ Detects NO_COVERAGE (demand > assigned)
- ✓ Detects CONSECUTIVE_DAYS (8+ working days)
- ✓ Detects MISSING_WEEKLY_OFF (week without off-day)
- ✓ Accepts valid rosters (all constraints met)
- ✓ Randomized testing (50 generated rosters): all valid or all issues flagged

---

### Module 3: `engine/suggestions.ts`
**Purpose:** Generate smart repair suggestions for violations.

**Input:**
- Violation (type, employeeId, date, etc.)
- Roster, master data

**Output:**
- Suggestion[] with:
  - `type`: "ASSIGN_FLOAT" | "SWAP_LEAVE" | "MOVE_ASSIGNMENT"
  - `employeeId`: Who to involve
  - `brandProcessId`: What to assign to
  - `date`: Which day
  - `reason`: Why this fix

**Ranking Logic:**
1. **For NO_COVERAGE (gaps):**
   - Rank by pod (same pod > other pod)
   - Rank by availability (float > permanent)
   - Rank by skill level (Lead > Executive)
   - Return top 3 suggestions

2. **For LEAVE_CONFLICT:**
   - Suggest swapping with someone free on that day
   - Or unassign the person

3. **For CONSECUTIVE_DAYS:**
   - Suggest inserting an off-day
   - Prioritize preferred off-day

**Key Design:**
- **Ranked**: Top suggestions first (UI shows top N)
- **Transparent**: User sees why suggestion is good
- **Non-binding**: User can apply, skip, or modify

**How used:**
- Issues panel shows top 3 suggestions per violation
- User clicks "Apply Fix" to implement
- Roster updates, re-validated

---

### Module 4: `engine/demand.ts`
**Purpose:** Calculate staffing requirement for a brand-process on a specific day.

**Input:**
- BrandProcess (with calendarType, minStaffDefault, minStaffOverrides)
- Date (string "YYYY-MM-DD")
- Holidays (Set of holiday dates)

**Output:**
- Number (minimum staff required)

**Algorithm:**
```
1. Check calendarType:
   - ALWAYS_365: Open every day → check overrides
   - NO_SUNDAY: Closed Sundays → return 0 if Sunday
   - MON_TO_FRI: Closed weekends → return 0 if Sat/Sun
   - DAILY_EXCEPT_HOLIDAYS: Closed on holidays → check if date is holiday

2. If day is closed: return 0

3. Get minStaff:
   - Start with minStaffDefault
   - If minStaffOverrides has this date: use override
   - Return minStaff
```

**Examples:**
- GlowSkin (ALWAYS_365): 1 person every day except dates in overrides
- UrbanKicks (MON_TO_FRI): 2 people Mon–Fri, 0 on weekends
- BrandX (NO_SUNDAY): 1 person Mon–Sat, 0 on Sundays

**Tests:**
- ✓ FreshBowl needs 2 on weekends (demand override)
- ✓ Holiday closes DAILY_EXCEPT_HOLIDAYS brands

---

### Module 5: `engine/availability.ts`
**Purpose:** Check if an employee is available to work on a specific date.

**Input:**
- Employee (with preferredOffDay)
- Date
- Leaves, Holidays, Current roster entries

**Output:**
- Boolean (true = available, false = not available)

**Checks (in order):**
1. Is date a public holiday? → Not available
2. Is employee on approved leave? → Not available
3. Is this their preferred off-day AND they don't have an off-day this week? → Not available (soft; prefer to avoid)
4. Are they already assigned 2 jobs on this day? → Not available (hard limit)
5. Otherwise → Available

**Used by:**
- Generator (to decide who to assign)
- Validator (to check conflicts)

---

### Module 6: `engine/coverage.ts`
**Purpose:** Calculate actual coverage for a brand-process on a date.

**Input:**
- Roster (all entries)
- BrandProcess
- Date

**Output:**
- Coverage object: `{ covered: number, required: number, gap: number }`

**Algorithm:**
```
1. Count employees assigned to this brand-process on this date:
   - WORKING: fully counts
   - COVERING (from other process): counts (float)
   
2. Get required from demand.ts

3. Return { covered, required, gap: Math.max(0, required - covered) }
```

**Used by:**
- Heatmap (to show coverage percentage)
- Validator (to detect NO_COVERAGE)
- Repairer (to find gaps to fix)

---

## Constraint System

### How Constraints Are Enforced

**Three-layer approach:**

```
Layer 1: Generator
└─ Tries to avoid violations (but doesn't guarantee)

Layer 2: Validator
└─ Detects all violations + flags them

Layer 3: Repairer
└─ Fixes critical violations (errors) + suggests fixes for warnings
```

### Constraint Severity Levels

**ERROR (Hard Constraint)**
- Must be fixed before publish
- Blocks deployment
- Examples: LEAVE_CONFLICT, NO_COVERAGE, DOUBLE_BOOKING

**WARNING (Soft Constraint)**
- Nice to fix but not required
- Doesn't block publish
- Examples: PREFERENCE_VIOLATED, CONSECUTIVE_DAYS

### Adding New Constraints

To add a new constraint:

1. **In `validator.ts`:**
```typescript
function checkNewConstraint(
  roster: Roster,
  masterData: MasterData
): Issue[] {
  const issues: Issue[] = [];
  // Check logic here
  return issues;
}
```

2. **In validator's main loop:**
```typescript
issues.push(...checkNewConstraint(roster, masterData));
```

3. **Write test** in `engine.test.ts`

4. **Document** in EXPLAINABLE.md

---

## Data Flow

### Workflow 1: Generate Roster
```
User clicks "Generate"
  ↓
FE: POST /api/roster { month: "2026-12" }
  ↓
API (route.ts):
  1. Load master data (employees, brands, leaves, holidays)
  2. Call engine.generateRoster() → RosterEntry[]
  3. Save to Prisma
  4. Call validator → Issue[]
  5. Return { roster, entries, issues, coverage }
  ↓
FE: Display grid with cells
   - Issue badge shows error count
   - Issues tab shows violations
```

### Workflow 2: Edit Cell
```
User clicks cell, changes status
  ↓
FE: PATCH /api/roster/entry
  { rosterId, employeeId, date, patch: { status: "LEAVE" } }
  ↓
API:
  1. Update DB
  2. Re-validate that date (all brand-processes)
  3. Return updated roster + new issues
  ↓
FE: Cell color updates
   - Issue count refreshes
   - Issues tab updates
```

### Workflow 3: Apply Fix
```
User clicks "Apply Fix" on issue
  ↓
FE: POST /api/roster/apply-fix
  { rosterId, employeeId, date, brandProcessId, action: "ASSIGN_FLOAT" }
  ↓
API:
  1. Apply fix (update entry)
  2. Re-validate
  3. Check if issue resolved
  4. Return updated roster + new issues
  ↓
FE: Error count decreases
   - Issue card disappears
   - Heatmap coverage updates
```

---

## Technical Q&A

### Q: Why is the engine isolated (no Prisma, no Next.js)?
**A:** Testability & portability.
- Can run engine in Node CLI, browser, worker thread
- No database dependency → fast tests
- Can validate rosters without HTTP
- Easy to port to different platform

### Q: Why 3 layers (generator, validator, repairer)?
**A:** Separation of concerns + proof of correctness.
- **Generator** = optimization algorithm (get a solution fast)
- **Validator** = correctness checker (independent proof)
- **Repairer** = fixes violations (tries smart swaps)

If generator + validator were same code, we'd never know if it was correct.

### Q: What if generator can't fix all violations?
**A:** Some violations are flagged as warnings, not errors.
- User can manually fix or accept
- Publish only allowed when errors = 0
- Warnings don't block

### Q: Why float coverage?
**A:** Single point of failure.
- If a brand has 1 permanent resource + 1 on leave = zero coverage
- Float trained across brands = safety net
- Repairer prioritizes floats for gap coverage

### Q: How to handle preferences vs demands?
**A:** Two-tier system.
- **Hard constraints** (errors): Must meet demand, no conflicts
- **Soft constraints** (warnings): Prefer off-days, minimize consecutive days

Publish blocked only on hard violations.

### Q: Can I disable a constraint?
**A:** Yes! In `validator.ts`, comment out the check:
```typescript
// issues.push(...checkPreferenceViolated(...));
```

Then rebuild & test to ensure other constraints still work.

### Q: What's the complexity of generation?
**A:** O(employees × days × brands) = O(32 × 30 × 20) ≈ 20k iterations.
- Each iteration is O(1) lookup
- Total: ~500ms on modern laptop
- Acceptable for UI (async)

### Q: How are floats ranked?
**A:** By pod proximity + availability.
1. Same pod (highest priority)
2. Free (available on that date)
3. Other pod
4. If still multiple: by seniority (Lead > Executive)

### Q: What if 2 employees want the same day off?
**A:** Generator tries to satisfy both. If conflict:
- One gets preferred day
- Other gets nearest day
- Flagged as PREFERENCE_VIOLATED (soft warning)

### Q: Can I export/import rosters?
**A:** Currently export to CSV only. Future: Import from CSV.
- API endpoint: `GET /api/roster/export?month=2026-12`
- Downloads roster as CSV

### Q: How to seed test data?
**A:** `prisma/seed.ts` runs on `npx prisma db seed`.
- Populates employees, brands, processes, assignments
- Adds sample leaves & holidays
- Deterministic (always same data)

### Q: What databases are supported?
**A:** PostgreSQL (production) + SQLite (local dev).
- Prisma abstracts differences
- Schema works on both
- Switch via `DATABASE_URL` env var

### Q: How to run tests locally?
**A:** `npm test` or `npm test -- --reporter=verbose`
- Uses Vitest (Vite test runner)
- Runs engine tests only (no DB needed)
- Fast (~1 second total)

### Q: Can I add fields to Employee?
**A:** Yes! Update `prisma/schema.prisma`:
```prisma
model Employee {
  // ... existing fields
  newField String?  @db.Text
}
```

Then:
```bash
npx prisma db push
npx prisma generate
npm test  # Verify tests still pass
```

### Q: What about performance at scale?
**A:** Current design scales to ~100 employees + 100 brands.
- Beyond that: consider batch generation or incremental updates
- Current: ~500ms for 32×20

### Q: Can validators be called from frontend?
**A:** No (intentional). Validators in backend only.
- Prevents tampering
- Central source of truth
- Ensures audit trail

---

## Glossary

| Term | Definition |
|------|-----------|
| **Brand** | Company (e.g., GlowSkin, UrbanKicks) |
| **Process** | Service function (e.g., Skincare, Retail) |
| **BrandProcess** | Specific service (GlowSkin/Skincare) with demand rules |
| **Employee** | Person with pod, role, skills, preferences |
| **Pod** | Team/location grouping (Alpha, Beta, Gamma, Delta) |
| **Float** | Employee trained across multiple brands (backup) |
| **Roster** | Monthly schedule for all employees |
| **RosterEntry** | One cell: employee + date + assignment |
| **Coverage** | How many assigned vs required for a brand-process-day |
| **Demand** | Minimum staff required (varies by calendar type, day, overrides) |
| **Constraint** | Rule to enforce (e.g., "no >6 consecutive days") |
| **Violation** | Broken constraint (error or warning) |
| **Repair** | Fix a violation (assign float, swap leave, etc.) |
| **Leave** | Approved time off (PLANNED, SICK, COMP_OFF) |
| **Holiday** | Public holiday (all brands closed or demand=0) |

---

**For more help, see README.md (project overview) or DEPLOYMENT_GUIDE.md (deployment steps).**
