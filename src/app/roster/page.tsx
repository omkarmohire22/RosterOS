"use client";

import { useEffect, useMemo, useState, useCallback, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { Navbar } from "@/components/Navbar";
import { Sidebar } from "@/components/Sidebar";

type Entry = {
  employeeId: number;
  date: string;
  status: "WORKING" | "WEEKLY_OFF" | "LEAVE" | "HOLIDAY" | "COMP_OFF" | "COVERING";
  brandProcessId: number | null;
  coveringBrandProcessId: number | null;
  note: string | null;
};
type Issue = {
  type: string;
  severity: "ERROR" | "WARNING";
  date: string | null;
  employeeId: number | null;
  brandProcessId: number | null;
  message: string;
  suggestedFixes: { kind: string; description: string; employeeId?: number; date?: string; brandProcessId?: number }[];
};
type CoverageCell = { date: string; brandProcessId: number; required: number; covered: number };
type RosterView = {
  roster: { id: number; month: string; status: string; version: number } | null;
  entries: Entry[];
  issues: Issue[];
  coverage: CoverageCell[];
};
type Overview = {
  pods: { id: number; name: string; leadEmployeeId: number | null }[];
  employees: { id: number; name: string; podId: number; role: string; isFloat: boolean; pod: { name: string } }[];
  brands: { id: number; name: string }[];
  processes: { id: number; name: string }[];
  brandProcesses: { id: number; brandId: number; processId: number; brand: { name: string }; process: { name: string }; calendarType: string; minStaffOverrides: string }[];
  assignments: { employeeId: number; brandProcessId: number; isPrimary: boolean }[];
  holidays: { date: string; name: string }[];
};

const STATUSES = ["WORKING", "WEEKLY_OFF", "LEAVE", "HOLIDAY", "COMP_OFF", "COVERING"] as const;

const STATUS_STYLE: Record<string, string> = {
  WORKING: "bg-blue-100 text-blue-800",
  WEEKLY_OFF: "bg-neutral-200 text-neutral-700",
  LEAVE: "bg-amber-100 text-amber-800",
  HOLIDAY: "bg-purple-100 text-purple-800",
  COMP_OFF: "bg-teal-100 text-teal-800",
  COVERING: "bg-emerald-100 text-emerald-800",
};

function daysOfMonth(month: string): string[] {
  const [y, m] = month.split("-").map(Number);
  const n = new Date(y, m, 0).getDate();
  return Array.from({ length: n }, (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`);
}
function dayName(date: string): string {
  return ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][new Date(date + "T00:00Z").getUTCDay()];
}

export default function RosterPageWrapper() {
  return (
    <Suspense fallback={<div className="flex items-center justify-center h-screen">Loading...</div>}>
      <RosterPage />
    </Suspense>
  );
}

function RosterPage() {
  const searchParams = useSearchParams();
  const [month, setMonth] = useState("2026-12");
  const [view, setView] = useState<"company" | "pod" | "brand" | "process" | "employee">("company");
  const [filterId, setFilterId] = useState<string>("");
  const [tab, setTab] = useState<"grid" | "heatmap" | "issues">(() => {
    const urlTab = searchParams.get("tab");
    return (urlTab === "grid" || urlTab === "heatmap" || urlTab === "issues") ? urlTab : "grid";
  });
  const [overview, setOverview] = useState<Overview | null>(null);
  const [roster, setRoster] = useState<RosterView | null>(null);
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState<{ employeeId: number; date: string } | null>(null);
  const [cellExplanation, setCellExplanation] = useState<any>(null);
  const [explainingCell, setExplainingCell] = useState<string | null>(null);

  const load = useCallback(async (m: string) => {
    try {
      const [o, r] = await Promise.all([
        fetch("/api/overview").then((x) => {
          if (!x.ok) throw new Error(`overview fetch failed: ${x.status}`);
          return x.json();
        }),
        fetch(`/api/roster?month=${m}`).then((x) => {
          if (!x.ok) throw new Error(`roster fetch failed: ${x.status}`);
          return x.json();
        }),
      ]);
      setOverview(o);
      setRoster(r);
    } catch (err) {
      console.error("Failed to load data:", err);
      setOverview(null);
      setRoster(null);
    }
  }, []);

  useEffect(() => {
    load(month);
  }, [month, load]);

  const generate = async () => {
    try {
      setBusy(true);
      const res = await fetch("/api/roster", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ month }),
      });
      if (!res.ok) throw new Error(`Generate failed: ${res.status}`);
      const r = await res.json();
      setRoster(r);
    } catch (err) {
      console.error("Generate error:", err);
      alert("Failed to generate roster. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const publish = async () => {
    try {
      setBusy(true);
      const res = await fetch("/api/roster", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ month, status: "PUBLISHED" }),
      });
      if (!res.ok) throw new Error(`Publish failed: ${res.status}`);
      await load(month);
    } catch (err) {
      console.error("Publish error:", err);
      alert("Failed to publish roster. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const editEntry = async (employeeId: number, date: string, patch: Partial<Entry>) => {
    if (!roster?.roster) return;
    try {
      setBusy(true);
      const res = await fetch("/api/roster/entry", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rosterId: roster.roster.id, employeeId, date, patch }),
      });
      if (!res.ok) throw new Error(`Edit failed: ${res.status}`);
      const r = await res.json();
      setRoster(r);
    } catch (err) {
      console.error("Edit error:", err);
      alert("Failed to update entry. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const explainCell = async (employeeId: number, date: string) => {
    if (!roster?.roster) return;
    try {
      setExplainingCell(`${employeeId}|${date}`);
      const res = await fetch("/api/roster/explain-cell", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rosterId: roster.roster.id, employeeId, date }),
      });
      if (!res.ok) throw new Error(`Explain failed: ${res.status}`);
      const ex = await res.json();
      setCellExplanation(ex);
    } catch (err) {
      console.error("Explain error:", err);
      alert("Failed to explain cell. Please try again.");
    } finally {
      setExplainingCell(null);
    }
  };

  const applyFix = async (fix: NonNullable<Issue["suggestedFixes"][number]>) => {
    if (!roster?.roster || fix.employeeId === undefined || !fix.date || fix.brandProcessId === undefined) return;
    try {
      setBusy(true);
      const res = await fetch("/api/roster/apply-fix", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rosterId: roster.roster.id, employeeId: fix.employeeId, date: fix.date, brandProcessId: fix.brandProcessId }),
      });
      if (!res.ok) throw new Error(`Apply fix failed: ${res.status}`);
      const r = await res.json();
      setRoster(r);
    } catch (err) {
      console.error("Apply fix error:", err);
      alert("Failed to apply fix. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const dates = useMemo(() => daysOfMonth(month), [month]);
  const holidays = useMemo(() => new Set(overview?.holidays.map((h) => h.date) ?? []), [overview]);
  const entryMap = useMemo(
    () => new Map((roster?.entries ?? []).map((e) => [`${e.employeeId}|${e.date}`, e])),
    [roster],
  );
  const empMap = useMemo(() => new Map((overview?.employees ?? []).map((e) => [e.id, e])), [overview]);
  const bpMap = useMemo(() => new Map((overview?.brandProcesses ?? []).map((b) => [b.id, b])), [overview]);

  // employees visible under the current view/filter
  const visibleEmployees = useMemo(() => {
    const all = overview?.employees ?? [];
    if (view === "company" || !filterId) return all;
    const id = +filterId;
    if (view === "pod") return all.filter((e) => e.podId === id);
    if (view === "employee") return all.filter((e) => e.id === id);
    // brand/process: employees assigned to any bp of that brand / that process
    const bps = (overview?.brandProcesses ?? []).filter((bp) =>
      view === "brand" ? bp.brandId === id : bp.processId === id,
    );
    const bpIds = new Set(bps.map((b) => b.id));
    const empIds = new Set(
      (overview?.assignments ?? []).filter((a) => bpIds.has(a.brandProcessId)).map((a) => a.employeeId),
    );
    return all.filter((e) => empIds.has(e.id));
  }, [view, filterId, overview]);

  const errors = roster?.issues.filter((i) => i.severity === "ERROR") ?? [];
  const warnings = roster?.issues.filter((i) => i.severity === "WARNING") ?? [];

  const brandLabel = (bpId: number | null | undefined) => {
    if (!bpId) return "";
    const bp = bpMap.get(bpId);
    return bp ? `${bp.brand.name}/${bp.process.name}` : "";
  };

  return (
    <div className="flex h-screen">
      <Sidebar errorCount={errors.length} />
      <div className="flex-1 flex flex-col">
        <Navbar
          month={month}
          onMonthChange={setMonth}
          status={roster?.roster?.status as "DRAFT" | "PUBLISHED" | null}
          version={roster?.roster?.version}
          errorCount={errors.length}
          onGenerate={generate}
          onPublish={publish}
          onExport={() => window.location.href = `/api/roster/export?month=${month}`}
          busyGenerate={busy}
          busyPublish={busy}
          canPublish={errors.length === 0}
        />
        <main className="flex-1 overflow-auto">
          <div className="max-w-7xl mx-auto px-6 py-8">
            <div className="space-y-4">
      {/* controls */}
      <div className="flex flex-wrap items-end gap-2">
        <div>
          <h1 className="text-2xl font-bold">Roster</h1>
          <p className="text-sm text-neutral-500">
            {roster?.roster
              ? `${roster.roster.status} · v${roster.roster.version} · ${errors.length} errors · ${warnings.length} warnings`
              : "No roster yet"}
          </p>
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} className="border rounded-md px-3 py-2 text-sm" />
          <button
            onClick={generate}
            disabled={busy}
            className="bg-blue-600 text-white px-4 py-2 rounded-md text-sm font-medium hover:bg-blue-700 disabled:opacity-50"
          >
            {busy ? "Working…" : roster?.roster ? "Regenerate" : "Generate"}
          </button>
          {roster?.roster && roster.roster.status !== "PUBLISHED" && (
            <button onClick={publish} disabled={busy || errors.length > 0} title={errors.length > 0 ? "Fix hard conflicts first" : ""}
              className="bg-emerald-600 text-white px-4 py-2 rounded-md text-sm font-medium hover:bg-emerald-700 disabled:opacity-40">
              Publish
            </button>
          )}
          {roster?.roster && (
            <a href={`/api/roster/export?month=${month}`} className="border px-4 py-2 rounded-md text-sm hover:bg-neutral-50">
              CSV
            </a>
          )}
        </div>
      </div>

      {/* view + tab selectors */}
      <div className="flex flex-wrap gap-2 items-center">
        <div className="flex gap-1 bg-white border rounded-md p-1">
          {(["company", "pod", "brand", "process", "employee"] as const).map((v) => (
            <button key={v} onClick={() => { setView(v); setFilterId(""); }}
              className={`px-3 py-1 rounded text-sm capitalize ${view === v ? "bg-blue-600 text-white" : "hover:bg-neutral-100"}`}>
              {v}
            </button>
          ))}
        </div>
        {view === "pod" && (
          <select value={filterId} onChange={(e) => setFilterId(e.target.value)} className="border rounded-md px-2 py-1.5 text-sm">
            <option value="">All pods</option>
            {overview?.pods.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        )}
        {view === "brand" && (
          <select value={filterId} onChange={(e) => setFilterId(e.target.value)} className="border rounded-md px-2 py-1.5 text-sm">
            <option value="">All brands</option>
            {overview?.brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
        )}
        {view === "process" && (
          <select value={filterId} onChange={(e) => setFilterId(e.target.value)} className="border rounded-md px-2 py-1.5 text-sm">
            <option value="">All processes</option>
            {overview?.processes.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        )}
        {view === "employee" && (
          <select value={filterId} onChange={(e) => setFilterId(e.target.value)} className="border rounded-md px-2 py-1.5 text-sm">
            <option value="">Choose employee</option>
            {overview?.employees.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
          </select>
        )}
        <div className="ml-auto flex gap-1 bg-white border rounded-md p-1">
          {(["grid", "heatmap", "issues"] as const).map((t) => (
            <button key={t} onClick={() => {
              setTab(t);
              window.history.replaceState(null, "", `?tab=${t}`);
            }}
              className={`px-3 py-1 rounded text-sm capitalize ${tab === t ? "bg-neutral-900 text-white" : "hover:bg-neutral-100"}`}>
              {t}{t === "issues" ? ` (${roster?.issues.length ?? 0})` : ""}
            </button>
          ))}
        </div>
      </div>

      {tab === "grid" && (
        <div className="border rounded-lg bg-white overflow-x-auto">
          <div className="flex flex-wrap gap-2 p-2 text-xs">
            {STATUSES.map((s) => (
              <span key={s} className={`px-2 py-0.5 rounded ${STATUS_STYLE[s]}`}>{s}</span>
            ))}
            <span className="text-neutral-400">· click a cell to edit (validator re-runs instantly)</span>
          </div>
          <table className="text-xs" style={{ borderCollapse: "collapse" }}>
            <thead>
              <tr>
                <th className="sticky left-0 bg-white z-10 text-left px-3 py-2 border-b font-semibold min-w-44">Employee</th>
                {dates.map((d) => (
                  <th key={d} className={`px-1 py-2 border-b font-medium ${dayName(d) === "Sun" ? "text-red-500" : ""} ${holidays.has(d) ? "bg-purple-50" : ""}`}>
                    <div>{d.slice(-2)}</div>
                    <div className="text-[10px] font-normal text-neutral-400">{dayName(d)}</div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visibleEmployees.map((emp) => (
                <tr key={emp.id}>
                  <td className="sticky left-0 bg-white z-10 px-3 py-1.5 border-b whitespace-nowrap">
                    <span className="font-medium">{emp.name}</span>
                    <span className="text-neutral-400 ml-1">{emp.isFloat ? "· float" : ""} {emp.pod?.name}</span>
                  </td>
                  {dates.map((d) => {
                    const e = entryMap.get(`${emp.id}|${d}`);
                    const isSel = selected?.employeeId === emp.id && selected?.date === d;
                    const cellKey = `${emp.id}|${d}`;
                    return (
                      <td key={d} className="p-0.5">
                        <button
                          onClick={() => setSelected(isSel ? null : { employeeId: emp.id, date: d })}
                          onContextMenu={(ev) => {
                            ev.preventDefault();
                            explainCell(emp.id, d);
                          }}
                          title={e ? `${e.status} ${e.note ?? ""} ${brandLabel(e.brandProcessId ?? e.coveringBrandProcessId)}\n(right-click for explanation)` : "no entry\n(right-click for why)"}
                          className={`w-8 h-8 rounded text-[10px] font-medium ${e ? STATUS_STYLE[e.status] : "bg-neutral-50 text-neutral-300"} ${isSel ? "ring-2 ring-blue-500" : ""} ${explainingCell === cellKey ? "opacity-50" : ""}`}
                        >
                          {e ? (e.status === "WORKING" ? brandLabel(e.brandProcessId).split("/")[0]?.slice(0, 2) ?? "W" : e.status === "COVERING" ? "CV" : e.status === "WEEKLY_OFF" ? "O" : e.status === "HOLIDAY" ? "H" : e.status === "COMP_OFF" ? "C" : "L") : "·"}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>

          {selected && (
            <CellEditor
              key={`${selected.employeeId}|${selected.date}`}
              entry={entryMap.get(`${selected.employeeId}|${selected.date}`)}
              employee={empMap.get(selected.employeeId)!}
              brandProcesses={overview?.brandProcesses ?? []}
              date={selected.date}
              busy={busy}
              onApply={(patch) => editEntry(selected.employeeId, selected.date, patch)}
              onClose={() => setSelected(null)}
            />
          )}

          {cellExplanation && (
            <CellExplanation
              explanation={cellExplanation}
              onClose={() => setCellExplanation(null)}
            />
          )}
        </div>
      )}

      {tab === "heatmap" && <Heatmap roster={roster} overview={overview} />}

      {tab === "issues" && (
        <IssuesPanel
          issues={roster?.issues ?? []}
          overview={overview}
          busy={busy}
          onApplyFix={applyFix}
        />
      )}
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}

function CellEditor({
  entry,
  employee,
  brandProcesses,
  date,
  busy,
  onApply,
  onClose,
}: {
  entry?: Entry;
  employee: { name: string; isFloat: boolean };
  brandProcesses: Overview["brandProcesses"];
  date: string;
  busy: boolean;
  onApply: (patch: Partial<Entry>) => void;
  onClose: () => void;
}) {
  const [status, setStatus] = useState(entry?.status ?? "WORKING");
  const [bpId, setBpId] = useState<number | "">(
    (entry?.status === "COVERING" ? entry.coveringBrandProcessId : entry?.brandProcessId) ?? "",
  );
  return (
    <div className="border-t p-4 bg-neutral-50">
      <div className="font-medium mb-2">
        {employee.name} · {date} ({dayName(date)}) {employee.isFloat ? "· float resource" : ""}
      </div>
      <div className="flex flex-wrap gap-2 items-center">
        <select className="border rounded-md px-2 py-1.5 text-sm" value={status} onChange={(e) => setStatus(e.target.value as Entry["status"])}>
          {STATUSES.map((s) => <option key={s}>{s}</option>)}
        </select>
        {(status === "WORKING" || status === "COVERING") && (
          <select className="border rounded-md px-2 py-1.5 text-sm" value={bpId} onChange={(e) => setBpId(e.target.value ? +e.target.value : "")}>
            <option value="">brand-process…</option>
            {brandProcesses.map((b) => <option key={b.id} value={b.id}>{b.brand.name} — {b.process.name}</option>)}
          </select>
        )}
        <button
          disabled={busy}
          onClick={() =>
            onApply(
              status === "COVERING"
                ? { status, coveringBrandProcessId: bpId || null, brandProcessId: null, note: "manual edit" }
                : status === "WORKING"
                  ? { status, brandProcessId: bpId || null, coveringBrandProcessId: null, note: "manual edit" }
                  : { status, brandProcessId: null, coveringBrandProcessId: null, note: "manual edit" },
            )
          }
          className="bg-blue-600 text-white px-3 py-1.5 rounded-md text-sm disabled:opacity-50"
        >
          Apply
        </button>
        <button onClick={onClose} className="text-sm text-neutral-500 hover:underline">close</button>
      </div>
      {entry?.note && <div className="text-xs text-neutral-500 mt-2">note: {entry.note}</div>}
    </div>
  );
}

function Heatmap({ roster, overview }: { roster: RosterView | null; overview: Overview | null }) {
  const [sel, setSel] = useState<{ bpId: number; date: string } | null>(null);
  if (!roster || !overview || !roster.roster) return <div className="text-neutral-500">No roster</div>;
  const dates = daysOfMonth(roster.roster.month);
  const bps = overview.brandProcesses;
  const cellOf = (bpId: number, date: string) => roster.coverage.find((c) => c.brandProcessId === bpId && c.date === date);
  const selectedIssues = sel
    ? roster.issues.filter((i) => i.brandProcessId === sel.bpId && i.date === sel.date)
    : [];
  const floatCover = roster.entries.filter(
    (e) => e.date === sel?.date && e.status === "COVERING" && e.coveringBrandProcessId === sel?.bpId,
  );

  return (
    <div className="space-y-3">
      <div className="border rounded-lg bg-white overflow-x-auto">
        <table className="text-xs" style={{ borderCollapse: "collapse" }}>
          <thead>
            <tr>
              <th className="sticky left-0 bg-white px-3 py-2 text-left border-b min-w-48">Brand — Process</th>
              {dates.map((d) => (
                <th key={d} className={`px-1 py-2 ${dayName(d) === "Sun" ? "text-red-500" : ""}`}>{d.slice(-2)}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {bps.map((bp) => (
              <tr key={bp.id}>
                <td className="sticky left-0 bg-white px-3 py-1 border-b whitespace-nowrap">
                  {bp.brand.name} — <span className="text-neutral-500">{bp.process.name}</span>
                  <div className="text-[10px] text-neutral-400">{bp.calendarType}</div>
                </td>
                {dates.map((d) => {
                  const c = cellOf(bp.id, d);
                  const required = c?.required ?? 0;
                  const covered = c?.covered ?? 0;
                  const tone =
                    required === 0
                      ? "bg-neutral-50 text-neutral-300"
                      : covered >= required
                        ? "bg-emerald-100 text-emerald-800"
                        : covered === 0
                          ? "bg-red-200 text-red-900"
                          : "bg-amber-200 text-amber-900";
                  return (
                    <td key={d} className="p-0.5">
                      <button
                        onClick={() => required > 0 && setSel({ bpId: bp.id, date: d })}
                        title={`${required} required, ${covered} covered`}
                        className={`w-8 h-7 rounded text-[10px] font-semibold ${tone} ${sel?.bpId === bp.id && sel.date === d ? "ring-2 ring-blue-500" : ""}`}
                      >
                        {required === 0 ? "·" : `${covered}/${required}`}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {sel && (
        <div className="border rounded-lg bg-white p-4 text-sm">
          <div className="font-medium mb-2">
            {bps.find((b) => b.id === sel.bpId)?.brand.name} — {bps.find((b) => b.id === sel.bpId)?.process.name} · {sel.date}
          </div>
          {selectedIssues.length === 0 ? (
            <div className="text-emerald-700">Coverage OK.</div>
          ) : (
            <ul className="space-y-2">
              {selectedIssues.map((i, k) => (
                <li key={k} className="flex items-start gap-2">
                  <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${i.severity === "ERROR" ? "bg-red-100 text-red-700" : "bg-amber-100 text-amber-700"}`}>{i.severity}</span>
                  <span>{i.message}</span>
                </li>
              ))}
            </ul>
          )}
          {floatCover.length > 0 && (
            <div className="mt-2 text-emerald-700">
              Covered by: {floatCover.map((f) => f.employeeId).join(", ")}
            </div>
          )}
          <div className="mt-2 text-neutral-500 text-xs">Click another red cell to inspect it.</div>
        </div>
      )}
    </div>
  );
}

function IssuesPanel({
  issues,
  overview,
  busy,
  onApplyFix,
}: {
  issues: Issue[];
  overview: Overview | null;
  busy: boolean;
  onApplyFix: (fix: Issue["suggestedFixes"][number]) => void;
}) {
  const [sev, setSev] = useState<"ALL" | "ERROR" | "WARNING">("ALL");
  const [bpFilter, setBpFilter] = useState("");
  const [explained, setExplained] = useState<Record<number, string>>({});
  const [explaining, setExplaining] = useState<number | null>(null);
  const empMap = new Map((overview?.employees ?? []).map((e) => [e.id, e.name]));
  const filtered = issues.filter(
    (i) => (sev === "ALL" || i.severity === sev) && (!bpFilter || String(i.brandProcessId) === bpFilter),
  );

  const explain = async (i: Issue, k: number) => {
    setExplaining(k);
    const r = await fetch("/api/explain", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ issue: i }),
    }).then((x) => x.json());
    setExplained((prev) => ({ ...prev, [k]: r.explanation }));
    setExplaining(null);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <select className="border rounded-md px-2 py-1.5 text-sm" value={sev} onChange={(e) => setSev(e.target.value as "ALL")}>
          <option value="ALL">All severities</option>
          <option value="ERROR">ERROR (hard)</option>
          <option value="WARNING">WARNING (soft)</option>
        </select>
        <select className="border rounded-md px-2 py-1.5 text-sm" value={bpFilter} onChange={(e) => setBpFilter(e.target.value)}>
          <option value="">All brand-processes</option>
          {overview?.brandProcesses.map((b) => (
            <option key={b.id} value={b.id}>{b.brand.name} — {b.process.name}</option>
          ))}
        </select>
      </div>
      <div className="border rounded-lg bg-white divide-y">
        {filtered.length === 0 && <div className="p-4 text-sm text-neutral-500">No issues match the filter.</div>}
        {filtered.map((i, k) => (
          <div key={k} className="p-3 text-sm">
            <div className="flex items-start gap-2">
              <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded shrink-0 ${i.severity === "ERROR" ? "bg-red-100 text-red-700" : "bg-amber-100 text-amber-700"}`}>{i.severity}</span>
              <span className="font-mono text-[10px] bg-neutral-100 px-1.5 py-0.5 rounded">{i.type}</span>
              {i.date && <b className="text-xs">{i.date}</b>}
              {i.employeeId && <span className="text-xs text-neutral-500">{empMap.get(i.employeeId)}</span>}
              <button
                onClick={() => explain(i, k)}
                disabled={explaining === k}
                className="ml-auto text-xs text-blue-600 hover:underline disabled:opacity-50"
              >
                {explaining === k ? "explaining…" : explained[k] ? "re-explain (AI)" : "explain (AI)"}
              </button>
            </div>
            <div className="mt-1">{i.message}</div>
            {explained[k] && (
              <div className="mt-2 border-l-2 border-blue-300 pl-2 text-xs text-neutral-600 bg-blue-50/50 rounded p-2">
                {explained[k]}
              </div>
            )}
            {i.suggestedFixes.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-2">
                {i.suggestedFixes.map((f, j) => (
                  <button
                    key={j}
                    disabled={busy}
                    onClick={() => onApplyFix(f)}
                    className="text-xs border border-emerald-300 bg-emerald-50 text-emerald-800 rounded-md px-2 py-1 hover:bg-emerald-100 disabled:opacity-50"
                    title={f.kind}
                  >
                    {f.kind === "ASSIGN_FLOAT" ? "🛟 " : "↔ "}
                    {f.description}
                  </button>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function CellExplanation({
  explanation,
  onClose,
}: {
  explanation: any;
  onClose: () => void;
}) {
  if (!explanation.success) {
    return (
      <div className="border-t p-4 bg-red-50">
        <div className="text-sm text-red-700">Error loading explanation: {explanation.error}</div>
        <button onClick={onClose} className="text-xs text-neutral-500 hover:underline mt-2">
          close
        </button>
      </div>
    );
  }

  return (
    <div className="border-t p-4 bg-blue-50 space-y-3">
      <div className="font-semibold text-blue-900">
        {explanation.employeeName} · {explanation.date} ({explanation.dayName})
        {explanation.isFloat && <span className="text-xs ml-2 bg-blue-200 text-blue-800 px-2 py-0.5 rounded">float</span>}
        {explanation.employeePod && <span className="text-xs ml-2 bg-neutral-200 text-neutral-800 px-2 py-0.5 rounded">{explanation.employeePod}</span>}
      </div>

      <div className="bg-white rounded-lg p-3 border border-blue-200">
        <div className="text-sm font-medium text-neutral-900">{explanation.reason}</div>
      </div>

      {explanation.brandProcess && (
        <div className="text-xs text-neutral-600 bg-white px-3 py-2 rounded-lg border border-neutral-200">
          <span className="font-semibold">Brand-Process:</span> {explanation.brandProcess}
        </div>
      )}

      <div className="text-sm text-neutral-700 bg-white px-3 py-2 rounded-lg border border-blue-200">
        <span className="font-semibold text-blue-900">Context:</span>
        <p className="mt-1">{explanation.context}</p>
      </div>

      {explanation.note && (
        <div className="text-xs text-neutral-500 italic bg-neutral-50 px-3 py-2 rounded">
          Note: {explanation.note}
        </div>
      )}

      <button
        onClick={onClose}
        className="text-xs text-neutral-500 hover:underline"
      >
        close explanation
      </button>
    </div>
  );
}
