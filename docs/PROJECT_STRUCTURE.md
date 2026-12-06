# RosterOS Project Structure

```
roster-os/
├── .github/
│   └── workflows/
│       └── ci.yml                      # GitHub Actions CI/CD pipeline
│
├── .kiro/                              # Kiro IDE configuration
│   └── [steering files, hooks, etc.]
│
├── docs/                               # Documentation
│   ├── ARCHITECTURE.md                 # System design, data model, algorithms
│   ├── DEPLOYMENT.md                   # Vercel + PostgreSQL setup
│   ├── URBANKICKS_SCENARIO.md         # Trade-off demo documentation
│   ├── PROJECT_STRUCTURE.md           # This file
│   └── screenshots/                    # Demo images and gifs
│
├── prisma/
│   ├── schema.prisma                   # Database schema (PostgreSQL)
│   ├── seed.ts                         # Sample data initialization
│   └── dev.db                          # Local SQLite (dev only)
│
├── public/                             # Static assets
│   └── *.svg                           # Icons, logos
│
├── scripts/                            # Utility scripts
│   ├── debug-engine.ts                 # Engine debugging
│   ├── debug-sundays.ts                # Sunday-off debugging
│   └── smoke-full.ts                   # Full smoke test
│
├── src/
│   ├── app/
│   │   ├── (dashboard)/                # Layout group
│   │   │   ├── layout.tsx              # Main dashboard layout
│   │   │   └── page.tsx                # Dashboard homepage
│   │   │
│   │   ├── api/
│   │   │   ├── assignments/route.ts    # GET all assignments
│   │   │   ├── crud/[entity]/route.ts  # CRUD operations (employees, brands, etc.)
│   │   │   ├── explain/route.ts        # AI conflict explanations
│   │   │   ├── overview/route.ts       # System metadata
│   │   │   ├── reset-demo/route.ts     # Reset to sample data (reviewer tool)
│   │   │   │
│   │   │   └── roster/
│   │   │       ├── route.ts            # POST generate, GET fetch, PATCH update
│   │   │       ├── apply-fix/route.ts  # Apply repair suggestion
│   │   │       ├── entry/route.ts      # PATCH single cell
│   │   │       ├── export/route.ts     # CSV export
│   │   │       ├── explain-cell/route.ts     # Explain why cell is in that state
│   │   │       └── analyze-trade-off/route.ts # Trade-off analysis
│   │   │
│   │   ├── changes/page.tsx            # Change simulator + demos
│   │   ├── data/page.tsx               # Data manager (CRUD UI)
│   │   ├── roster/page.tsx             # Roster grid + heatmap + issues
│   │   │
│   │   ├── layout.tsx                  # Root layout
│   │   ├── globals.css                 # Global styles
│   │   ├── page.tsx                    # Dashboard homepage
│   │   └── favicon.ico
│   │
│   ├── components/
│   │   ├── Navbar.tsx                  # Top bar (month, generate, publish, export)
│   │   ├── Sidebar.tsx                 # Left sidebar (navigation)
│   │   └── Stat.tsx                    # KPI stat card
│   │
│   ├── engine/
│   │   ├── index.ts                    # Main exports
│   │   ├── types.ts                    # TypeScript interfaces
│   │   ├── dates.ts                    # Date utilities (weekday, week start)
│   │   ├── demand.ts                   # Demand calculation (minStaff per day)
│   │   ├── availability.ts             # Employee availability checks
│   │   ├── coverage.ts                 # Coverage metrics
│   │   ├── generator.ts                # Initial roster generation
│   │   ├── validator.ts                # Constraint validation (10+ checks)
│   │   ├── repairer.ts                 # Repair suggestions (floats, swaps)
│   │   ├── suggestions.ts              # Suggested fixes
│   │   ├── fixtures.ts                 # Test scenarios (GlowSkin, UrbanKicks, etc.)
│   │   │
│   │   └── __tests__/                  # Test suite
│   │       └── engine.test.ts          # 23 unit tests
│   │
│   ├── lib/
│   │   ├── prisma.ts                   # Prisma client singleton
│   │   ├── roster-service.ts           # Business logic (generate, validate, repair)
│   │   └── engine-data.ts              # Data conversion (Prisma → Engine)
│   │
│   └── server/                         # Optional: server utilities
│
├── .env.example                        # Environment variables template
├── .env                                # Environment variables (secrets)
├── .gitignore                          # Git ignore rules
│
├── AGENTS.md                           # Kiro configuration (do not edit)
├── ARCHITECTURE.md                     # Symlink to docs/ARCHITECTURE.md
├── README.md                           # Main documentation
├── TIER1_COMPLETION.md                 # Tier 1 completion summary
├── TIER2_ITEM2_COMPLETION.md          # UrbanKicks scenario summary
│
├── eslint.config.mjs                   # ESLint configuration
├── next.config.ts                      # Next.js configuration
├── tsconfig.json                       # TypeScript configuration
├── vitest.config.ts                    # Vitest configuration
│
├── package.json                        # Dependencies
├── package-lock.json                   # Lockfile
│
└── LICENSE                             # MIT License
```

---

## 📂 Directory Purposes

### `/src/engine/` – Pure TypeScript, No External Dependencies
- **Goal:** Portable, testable, unit-testable scheduling logic
- **Rule:** No Prisma, no Next.js imports here
- **Contains:**
  - Date utilities
  - Demand calculations
  - Generator (initial roster)
  - Validator (constraint checks)
  - Repairer (float coverage, leave swaps)
  - 23 unit tests

### `/src/app/api/` – REST API Endpoints
- **Purpose:** Bridge between UI and business logic
- **Pattern:** Each endpoint is `/api/[resource]/route.ts`
- **Key endpoints:**
  - `/api/roster` – Generate, fetch, update rosters
  - `/api/roster/entry` – Edit single cell
  - `/api/roster/explain-cell` – Explain why a cell has that value
  - `/api/reset-demo` – Reload sample data (reviewer tool)
  - `/api/crud/[entity]` – CRUD operations

### `/src/app/` – React Pages
- **Dashboard** (`/`) – System overview, KPIs, demo buttons
- **Roster** (`/roster`) – Grid, heatmap, issues tabs
- **Data** (`/data`) – CRUD manager for employees, brands, etc.
- **Changes** (`/changes`) – Scenario simulator, demos

### `/docs/` – External Documentation
- **ARCHITECTURE.md** – System design, algorithms, data flow
- **DEPLOYMENT.md** – Production deployment (Vercel + PostgreSQL)
- **URBANKICKS_SCENARIO.md** – Trade-off demo guide
- **PROJECT_STRUCTURE.md** – This file

### `/prisma/` – Database
- **schema.prisma** – Database schema (PostgreSQL or SQLite)
- **seed.ts** – Initial data (32 employees, 20 brands, etc.)
- **dev.db** – Local SQLite (development only)

### `.github/workflows/` – CI/CD
- **ci.yml** – GitHub Actions pipeline
  - Runs `npm test` (23 tests)
  - Runs `npm run build`
  - Uploads build artifacts
  - Displays status badge

---

## 🏗️ Architecture Layers

```
┌─────────────────────────────────────┐
│          UI (React)                  │
│  Pages: Dashboard, Roster, Data      │
└──────────────┬──────────────────────┘
               │ HTTP
┌──────────────▼──────────────────────┐
│          API (Next.js)               │
│  Endpoints: /api/roster, /api/crud   │
└──────────────┬──────────────────────┘
               │ Business Logic
┌──────────────▼──────────────────────┐
│      Engine (Pure TypeScript)        │
│  Generator, Validator, Repairer      │
│  NO Prisma, NO Next.js imports       │
└──────────────┬──────────────────────┘
               │ Data Access
┌──────────────▼──────────────────────┐
│    Database (Prisma + PostgreSQL)    │
│    or SQLite (local dev)             │
└─────────────────────────────────────┘
```

---

## 🔄 Data Flow: Generating a Roster

```
1. User clicks "Generate" on dashboard
   ↓
2. POST /api/roster { month: "2026-12" }
   ↓
3. API loads from database:
   - 32 employees
   - 20 brands, 5 processes
   - Assignments
   - Holidays, leaves
   ↓
4. Convert to EngineInput (src/lib/engine-data.ts)
   ↓
5. Run engine (src/engine/index.ts):
   - Generate initial roster (generator.ts)
   - Validate constraints (validator.ts)
   - Repair violations (repairer.ts)
   ↓
6. Convert back to database format
   ↓
7. Save to prisma.roster + prisma.rosterEntry
   ↓
8. Return to UI: { roster, entries, issues, coverage }
   ↓
9. UI displays roster grid + issues + heatmap
```

---

## 🧪 Testing

**Location:** `src/engine/engine.test.ts`

**Test Categories:**
- 3 date utilities
- 2 demand calculations
- 10 engine + validator integration tests
- 8 validator independence tests

**Run tests:**
```bash
npm test                    # All 23 tests
npm test -- --reporter=verbose
npm test -- engine.test.ts
```

---

## 📦 Key Dependencies

| Package | Purpose |
|---------|---------|
| `next@16.5.0` | React framework + server |
| `react@19.3.1` | UI library |
| `@prisma/client@6.19.3` | Database ORM |
| `tailwindcss@4.3.3` | Styling |
| `lucide-react` | Icons |
| `vitest@5.1.2` | Testing |
| `typescript@5` | Type safety |

---

## 🚀 Development Workflow

1. **Setup** – `npm install`
2. **Database** – `npx prisma db push && npx prisma db seed`
3. **Dev server** – `npm run dev`
4. **Tests** – `npm test`
5. **Build** – `npm run build`
6. **Lint** – `npm run lint`

---

## 🎯 Code Quality Rules

1. **Engine is portable** – `/src/engine` has zero Prisma or Next.js imports
2. **API is thin** – Routes delegate to `src/lib/roster-service.ts`
3. **Tests are deterministic** – Same input → same output every time
4. **Docs are authoritative** – One source of truth per topic

---

## 📞 For Reviewers

- **Want to understand the code?** Start with `docs/ARCHITECTURE.md`
- **Want to deploy?** Follow `docs/DEPLOYMENT.md`
- **Want to understand trade-offs?** Read `docs/URBANKICKS_SCENARIO.md`
- **Want to verify tests?** Run `npm test` and check `src/engine/engine.test.ts`
- **Want to see the UI?** Open `http://localhost:3000` after `npm run dev`
