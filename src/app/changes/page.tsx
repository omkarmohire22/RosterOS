"use client";

import { useEffect, useMemo, useState, useCallback } from "react";
import { Navbar } from "@/components/Navbar";
import { Sidebar } from "@/components/Sidebar";

type Issue = {
  type: string;
  severity: "ERROR" | "WARNING";
  date: string | null;
  employeeId: number | null;
  brandProcessId: number | null;
  message: string;
  suggestedFixes: { kind: string; description: string; employeeId?: number; date?: string; brandProcessId?: number }[];
};
type RosterView = {
  roster: { id: number; month: string; status: string; version: number } | null;
  entries: { employeeId: number; date: string; status: string; coveringBrandProcessId: number | null }[];
  issues: Issue[];
  coverage: { date: string; brandProcessId: number; required: number; covered: number }[];
};
type Overview = {
  employees: { id: number; name: string; isFloat: boolean }[];
  brandProcesses: { id: number; brand: { name: string }; process: { name: string } }[];
  leaves: { id: number; employeeId: number; date: string; type: string }[];
};

export default function ChangesPage() {
  const [month, setMonth] = useState("2026-12");
  const [overview, setOverview] = useState<Overview | null>(null);
  const [roster, setRoster] = useState<RosterView | null>(null);
  const [before, setBefore] = useState<Issue[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [tradeOffAnalysis, setTradeOffAnalysis] = useState<any>(null);

  // change form
  const [empId, setEmpId] = useState<number | "">("");
  const [date, setDate] = useState("2026-12-18");
  const [type, setType] = useState("PLANNED");

  const load = useCallback(async (m: string) => {
    const [o, r] = await Promise.all([
      fetch("/api/overview").then((x) => x.json()),
      fetch(`/api/roster?month=${m}`).then((x) => x.json()),
    ]);
    setOverview(o);
    setRoster(r);
  }, []);

  useEffect(() => {
    load(month);
  }, [month, load]);

  const after = roster?.issues ?? [];
  const beforeIssues = before ?? after;
  const empName = (id: number | null) => overview?.employees.find((e) => e.id === id)?.name ?? id;

  const addOrReplaceLeave = async (employeeId: number, date: string, type: string) => {
    // remove any existing leave for that employee/date so the demo is repeatable
    const leaves = overview?.leaves ?? [];
    const existing = leaves.find((l) => l.employeeId === employeeId && l.date === date);
    if (existing) {
      await fetch("/api/crud/leaves", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "delete", id: existing.id }),
      });
    }
    await fetch("/api/crud/leaves", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "create",
        data: { employeeId, date, type, status: "APPROVED", reason: "Change scenario" },
      }),
    });
    // refresh overview (for future duplicate checks)
    setOverview(await fetch("/api/overview").then((x) => x.json()));
  };

  const simulate = async () => {
    if (!empId || !date) return;
    setBusy(true);
    setBefore(after); // snapshot
    await addOrReplaceLeave(empId, date, type);
    // stored roster stays; the validator re-runs and reveals the impact
    const r = await fetch(`/api/roster?month=${month}`).then((x) => x.json());
    setRoster(r);
    setBusy(false);
  };

  const runScenario = async () => {
    // one-click demo: Priya (GlowSkin's sole resource) takes leave on the 18th
    const priya = overview?.employees.find((e) => e.name === "Priya Sharma");
    if (!priya) return;
    setEmpId(priya.id);
    setDate(`${month}-18`);
    setBusy(true);
    setBefore(after);
    await addOrReplaceLeave(priya.id, `${month}-18`, "PLANNED");
    const r = await fetch(`/api/roster?month=${month}`).then((x) => x.json());
    setRoster(r);
    setBusy(false);
  };

  const applyFix = async (fix: Issue["suggestedFixes"][number]) => {
    if (!roster?.roster || fix.employeeId === undefined || !fix.date || fix.brandProcessId === undefined) return;
    setBusy(true);
    const r = await fetch("/api/roster/apply-fix", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        rosterId: roster.roster.id,
        employeeId: fix.employeeId,
        date: fix.date,
        brandProcessId: fix.brandProcessId,
      }),
    }).then((x) => x.json());
    setRoster(r);
    setBusy(false);
  };

  const regenerate = async () => {
    setBusy(true);
    const r = await fetch("/api/roster", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ month }),
    }).then((x) => x.json());
    setRoster(r);
    setBefore(null);
    setBusy(false);
  };

  const runUrbanKicksTrade = async () => {
    // UrbanKicks demo: Rahul unavailable, suggest Rohan (float) but costs his weekly off
    const rohan = overview?.employees.find((e) => e.name === "Rohan");
    const rahul = overview?.employees.find((e) => e.name === "Rahul Verma");
    if (!rohan || !rahul) return;

    setBusy(true);
    try {
      const analysis = await fetch("/api/roster/analyze-trade-off", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          month,
          unavailableEmployeeId: rahul.id,
          availableFloatId: rohan.id,
        }),
      }).then((x) => x.json());
      setTradeOffAnalysis(analysis);
    } catch (error) {
      console.error("Trade-off analysis failed:", error);
    }
    setBusy(false);
  };

  const newErrors = useMemo(
    () => after.filter((a) => a.severity === "ERROR" && !beforeIssues.some((b) => b.type === a.type && b.date === a.date && b.message === a.message)),
    [after, beforeIssues],
  );
  const resolved = useMemo(
    () => beforeIssues.filter((b) => b.severity === "ERROR" && !after.some((a) => a.type === b.type && a.date === b.date && a.message === b.message)),
    [after, beforeIssues],
  );

  return (
    <div className="flex h-screen">
      <Sidebar errorCount={after.filter((i) => i.severity === "ERROR").length} />
      <div className="flex-1 flex flex-col">
        <Navbar
          month={month}
          onMonthChange={setMonth}
          status={roster?.roster?.status as "DRAFT" | "PUBLISHED" | null}
          version={roster?.roster?.version}
          errorCount={after.filter((i) => i.severity === "ERROR").length}
          onGenerate={regenerate}
          onPublish={() => {}}
          onExport={() => {}}
          busyGenerate={busy}
          busyPublish={false}
          canPublish={true}
        />
        <main className="flex-1 overflow-auto">
          <div className="max-w-7xl mx-auto px-6 py-8">
            <div className="space-y-5">
      <div className="flex flex-wrap items-end gap-3">
        <div>
          <h1 className="text-2xl font-bold">Change Simulator</h1>
          <p className="text-sm text-neutral-500">
            Add a leave after generation, watch the gap appear, apply the suggested fix.
          </p>
        </div>
        <div className="ml-auto flex gap-2">
          <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} className="border rounded-md px-3 py-2 text-sm" />
          <button
            onClick={runScenario}
            disabled={busy}
            className="bg-blue-600 text-white px-4 py-2 rounded-md text-sm font-medium hover:bg-blue-700 disabled:opacity-50"
          >
            Run change scenario (GlowSkin)
          </button>
          <button
            onClick={runUrbanKicksTrade}
            disabled={busy}
            className="bg-indigo-600 text-white px-4 py-2 rounded-md text-sm font-medium hover:bg-indigo-700 disabled:opacity-50"
          >
            Trade-off scenario (UrbanKicks)
          </button>
        </div>
      </div>

      <div className="border rounded-lg bg-white p-4 space-y-3">
        <div className="font-medium">Add a change</div>
        <div className="flex flex-wrap gap-2 items-center">
          <select className="border rounded-md px-2 py-1.5 text-sm" value={empId} onChange={(e) => setEmpId(e.target.value ? +e.target.value : "")}>
            <option value="">Employee…</option>
            {overview?.employees.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
          </select>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="border rounded-md px-2 py-1.5 text-sm" />
          <select className="border rounded-md px-2 py-1.5 text-sm" value={type} onChange={(e) => setType(e.target.value)}>
            <option>PLANNED</option>
            <option>SICK</option>
            <option>COMP_OFF</option>
          </select>
          <button onClick={simulate} disabled={busy || !empId} className="bg-blue-600 text-white px-3 py-1.5 rounded-md text-sm disabled:opacity-50">
            Add leave & simulate
          </button>
          <button onClick={regenerate} disabled={busy} className="border px-3 py-1.5 rounded-md text-sm hover:bg-neutral-50">
            Regenerate month (repair)
          </button>
        </div>
      </div>

      <div className="grid md:grid-cols-3 gap-4">
        <div className="border rounded-lg bg-white p-4">
          <div className="text-xs uppercase text-neutral-400">Before</div>
          <div className="text-2xl font-bold">{beforeIssues.filter((i) => i.severity === "ERROR").length} errors</div>
          <div className="text-xs text-neutral-500">{beforeIssues.length} issues total</div>
        </div>
        <div className="border rounded-lg bg-white p-4">
          <div className="text-xs uppercase text-neutral-400">After the change</div>
          <div className={`text-2xl font-bold ${after.filter((i) => i.severity === "ERROR").length > beforeIssues.filter((i) => i.severity === "ERROR").length ? "text-red-600" : "text-emerald-600"}`}>
            {after.filter((i) => i.severity === "ERROR").length} errors
          </div>
          <div className="text-xs text-neutral-500">{after.length} issues total</div>
        </div>
        <div className="border rounded-lg bg-white p-4">
          <div className="text-xs uppercase text-neutral-400">Net effect</div>
          <div className="text-sm mt-1">
            {newErrors.length} new error{newErrors.length === 1 ? "" : "s"}, {resolved.length} resolved
          </div>
        </div>
      </div>

      {newErrors.length > 0 && (
        <div className="border border-red-200 bg-red-50 rounded-lg p-4 space-y-3">
          <div className="font-semibold text-red-800">New gaps created by this change</div>
          {newErrors.map((e, i) => (
            <div key={i} className="text-sm">
              <span className="font-mono text-[10px] bg-white px-1.5 rounded border">{e.type}</span>{" "}
              {e.date && <b>{e.date}</b>} {e.message}
              {e.suggestedFixes.length > 0 && (
                <div className="mt-1 flex flex-wrap gap-2">
                  {e.suggestedFixes.map((f, j) => (
                    <button
                      key={j}
                      disabled={busy}
                      onClick={() => applyFix(f)}
                      className="text-xs border border-emerald-300 bg-white text-emerald-800 rounded-md px-2 py-1 hover:bg-emerald-50"
                    >
                      Apply: {f.description}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {after.length > 0 && (
        <div className="border rounded-lg bg-white divide-y">
          <div className="p-3 font-medium text-sm">All current issues</div>
          {after.slice(0, 20).map((i, k) => (
            <div key={k} className="p-3 text-sm flex items-start gap-2">
              <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${i.severity === "ERROR" ? "bg-red-100 text-red-700" : "bg-amber-100 text-amber-700"}`}>{i.severity}</span>
              <span className="font-mono text-[10px] bg-neutral-100 px-1.5 rounded">{i.type}</span>
              <span>{i.date && <b>{i.date} </b>}{i.message}</span>
            </div>
          ))}
        </div>
      )}

      {tradeOffAnalysis && (
        <div className="border rounded-lg bg-gradient-to-br from-indigo-50 to-blue-50 p-6 space-y-4">
          <div className="font-semibold text-lg text-indigo-900">{tradeOffAnalysis.scenario}</div>
          <p className="text-sm text-indigo-800">{tradeOffAnalysis.description}</p>

          <div className="grid md:grid-cols-2 gap-4">
            <div className="bg-white rounded-lg p-4 border border-indigo-200">
              <div className="text-xs font-semibold text-indigo-600 uppercase">Original coverage</div>
              <div className="mt-2 space-y-1 text-sm">
                <div>{tradeOffAnalysis.originalCoverage.errors} errors</div>
                <div>{tradeOffAnalysis.originalCoverage.warnings} warnings</div>
                <div className="text-neutral-500">{tradeOffAnalysis.originalCoverage.coverageGapsOnDate} gaps on the date</div>
              </div>
            </div>

            <div className="bg-white rounded-lg p-4 border border-red-200">
              <div className="text-xs font-semibold text-red-600 uppercase">With unavailable employee</div>
              <div className="mt-2 space-y-1 text-sm">
                <div className="font-bold text-red-700">{tradeOffAnalysis.tradeOffScenario.errors} errors</div>
                <div>{tradeOffAnalysis.tradeOffScenario.warnings} warnings</div>
                <div className="text-red-600 font-medium">{tradeOffAnalysis.tradeOffScenario.coverageGapsOnDate} NEW gaps</div>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg p-4 border-l-4 border-amber-400">
            <div className="text-xs font-semibold text-amber-700 uppercase mb-2">The Trade-off</div>
            <div className="text-sm space-y-2">
              <div className="font-medium">{tradeOffAnalysis.tradeOff.description}</div>
              <div className="text-amber-800">
                <b>Cost:</b> {tradeOffAnalysis.tradeOff.cost}
              </div>
              <div className="text-emerald-800">
                <b>Benefit:</b> {tradeOffAnalysis.tradeOff.benefit}
              </div>
              <div className={`font-semibold text-sm mt-3 ${tradeOffAnalysis.tradeOff.recommendation.includes("ACCEPT") ? "text-emerald-700 bg-emerald-50" : "text-red-700 bg-red-50"} px-3 py-2 rounded`}>
                {tradeOffAnalysis.tradeOff.recommendation}
              </div>
            </div>
          </div>

          {tradeOffAnalysis.detailedIssues.withoutFloat.length > 0 && (
            <div className="bg-white rounded-lg p-4 border border-red-200">
              <div className="font-semibold text-sm text-red-800 mb-2">Coverage gaps without float:</div>
              {tradeOffAnalysis.detailedIssues.withoutFloat.map((issue: any, i: number) => (
                <div key={i} className="text-sm text-neutral-700 mb-1">
                  • {issue.message}
                </div>
              ))}
            </div>
          )}

          {tradeOffAnalysis.detailedIssues.withFloat.length > 0 && (
            <div className="bg-white rounded-lg p-4 border border-emerald-200">
              <div className="font-semibold text-sm text-emerald-800 mb-2">Covered by float resources:</div>
              {tradeOffAnalysis.detailedIssues.withFloat.map((entry: any, i: number) => (
                <div key={i} className="text-sm text-neutral-700 mb-1">
                  • {entry.employeeName} covers on {entry.date}
                </div>
              ))}
            </div>
          )}

          <button
            onClick={() => setTradeOffAnalysis(null)}
            className="text-sm text-neutral-500 hover:underline"
          >
            Close analysis
          </button>
        </div>
      )}
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
