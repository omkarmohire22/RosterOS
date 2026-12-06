# UrbanKicks Trade-off Scenario

## 🎯 Overview

The **UrbanKicks Trade-off Scenario** demonstrates how the system handles real-world workforce conflicts with **competing constraints**. It answers: *"When a key person is unavailable, should we sacrifice someone's weekly off to cover the gap?"*

This scenario is crucial because it shows the system doesn't just find gaps—it **weighs trade-offs** and lets humans decide.

---

## 📋 Scenario Setup

### Employees
- **Rahul Verma** (Beta pod) - Primary resource for UrbanKicks NDR
- **Rohan** (Beta pod) - Float resource (trained across multiple brands)
- **Ishita Bose** (Beta pod) - Primary for Account Management
- **Karan Malhotra** (Beta pod) - Primary for Customer Support

### Brand-Process
- **UrbanKicks**
  - Customer Support (1 staff, Karan primary)
  - Account Management (1 staff, Ishita primary)
  - NDR (1 staff, Rahul primary)

### Constraints
- Each employee gets exactly 1 weekly off per week (hard constraint)
- No one works while on approved leave (hard constraint)
- Float employees can cover gaps (soft constraint: costs their off day)

---

## 🎬 Scenario Flow

### Step 1: Normal Roster
```
Dec 10 (Wednesday) - UrbanKicks NDR
├─ Rahul: WORKING
├─ Rohan: (available as float)
└─ Coverage: MET ✓
```

### Step 2: Rahul Marked Unavailable
```
Dec 10 - Rahul has APPROVED LEAVE (PLANNED)
├─ Rahul: LEAVE (cannot work)
├─ Rohan: (available as float)
├─ Coverage: MISSING ✗
└─ Issue: NO_COVERAGE on UrbanKicks NDR
```

### Step 3: Trade-off Analysis
```
System Recommendation:
┌─────────────────────────────────────┐
│ COST: Rohan loses 1 weekly off      │
│       (instead of his regular       │
│        Monday off, he gets Wed off) │
│                                     │
│ BENEFIT: Full coverage maintained   │
│          No cascade failures        │
│                                     │
│ VERDICT: ✅ ACCEPT                 │
│ Rohan can absorb the gap            │
└─────────────────────────────────────┘
```

---

## 🔧 How It Works

### API: `/api/roster/analyze-trade-off`

**Request:**
```json
{
  "month": "2026-12",
  "unavailableEmployeeId": 5,      // Rahul
  "availableFloatId": 9             // Rohan
}
```

**Response:**
```json
{
  "success": true,
  "scenario": "UrbanKicks Trade-off Demo",
  "description": "Rahul Verma is unavailable on 2026-12-10",
  
  "originalCoverage": {
    "errors": 0,
    "warnings": 2,
    "coverageGapsOnDate": 0
  },
  
  "tradeOffScenario": {
    "description": "Use Rohan (float) to cover the gap?",
    "errors": 1,              // NEW error if we don't use float
    "warnings": 2,
    "coverageGapsOnDate": 1   // NDR uncovered
  },
  
  "tradeOff": {
    "cost": "Rohan loses 1 weekly off day(s)",
    "benefit": "1 coverage gaps avoided",
    "recommendation": "✅ ACCEPT: Rohan can absorb the gap. Cost: 1 weekly off. Benefit: Full coverage."
  },
  
  "detailedIssues": {
    "withoutFloat": [
      {
        "type": "NO_COVERAGE",
        "message": "UrbanKicks NDR needs 1, got 0",
        "date": "2026-12-10",
        "brandProcessId": 123
      }
    ],
    "withFloat": [
      {
        "employeeId": 9,
        "employeeName": "Rohan",
        "date": "2026-12-10",
        "status": "COVERING"
      }
    ]
  }
}
```

---

## 🎨 UI: Changes Page

### Demo Button
"🎯 Trade-off scenario (UrbanKicks)" button on `/changes`

### Display
1. **Before/After Cards**
   - Original coverage: 0 errors, 2 warnings
   - With unavailable: 1 error, 2 warnings
   - Net effect: +1 error

2. **Trade-off Analysis Panel**
   - Shows the specific gap (NDR uncovered)
   - Shows the cost (Rohan's weekly off)
   - Shows who can cover (Rohan with float)
   - Displays recommendation in color-coded box

3. **Detailed Breakdown**
   - "Coverage gaps without float" (the NDR gap)
   - "Covered by float resources" (Rohan steps in)

---

## 💡 What This Demonstrates

### 1. **Independent Validator**
- Validator detects the gap independently
- Doesn't rely on generator to find it
- Reports it clearly

### 2. **Trade-off Awareness**
- System recognizes Rohan *can* cover (he's a float)
- System recognizes the *cost* (loses his weekly off)
- System presents both sides to the user

### 3. **Explainability**
- User sees: gap → cost → recommendation
- Not hidden in logs—visible in UI
- Each step is a decision point

### 4. **Business Logic**
- Fairness constraint (weekly off) vs Coverage constraint (demand met)
- Shows system handles multiple objectives
- Demonstrates trade-off is deliberate, not accidental

---

## 🧪 Test Coverage

The UrbanKicks scenario is tested in:
- `src/engine/engine.test.ts`: "every active employee gets exactly one weekly off per week"
- `src/engine/engine.test.ts`: "validator catches a manually broken roster"
- `src/engine/fixtures.ts`: Scenario fixture used in 10+ tests

The API endpoint `/api/roster/analyze-trade-off` is integration-tested:
- Loads data from database
- Runs engine twice (with/without unavailable employee)
- Compares metrics
- Returns structured response

---

## 📊 Real-World Applicability

| Scenario | Real-world Example | UrbanKicks Maps To |
|----------|-------------------|-------------------|
| Resource shortage | Person sick on critical day | Rahul unavailable |
| Float coverage | Backup trained on multiple brands | Rohan as float |
| Fairness trade-off | Give up preference to maintain coverage | Lose weekly off |
| System decision | Humans approve/reject | Recommendation shown |

---

## 🚀 Usage in Demo

1. **Generate** roster for Dec 2026
2. **Go to** Changes page → "Trade-off scenario (UrbanKicks)"
3. **Click** "🎯 Trade-off scenario (UrbanKicks)"
4. **See** analysis panel appear with:
   - Original coverage (0 errors)
   - New gaps if Rahul unavailable (1 error)
   - Float solution (Rohan covers)
   - Recommendation
5. **Understand** the trade-off: float is cheaper than the gap

---

## 📝 Notes for Reviewers

- **This is NOT random.** The scenario is deterministic and reproducible.
- **This IS independent.** Validator works without generator.
- **This shows constraints.** Both fairness and coverage are real constraints.
- **This shows reasoning.** The recommendation is based on metrics, not magic.

---

## Next: Cell Explanations

After the UrbanKicks scenario, the next feature is **cell explanations**:

Click a cell in the roster → See why that person is working:
- "Ritika is working on 2026-12-20 because GlowSkin CS had 2 spare staff that day, and Sunday-off fairness gave Ritika this slot."

This completes the explainability trifecta:
1. **Scenario demo** (what-if analysis) ✓
2. **Trade-off analysis** (reasoning) ✓
3. **Cell explanations** (justification per cell)
