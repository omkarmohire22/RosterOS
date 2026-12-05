"use client";

import { useEffect, useMemo, useState, useCallback } from "react";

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

export default function RosterPage() {
  const [month, setMonth] = useState("2026-12");
  const [view, setView] = useState<"company" | "pod" | "brand" | "process" | "employee">("company");
  const [filterId, setFilterId] = useState<string>("");
  const [tab, setTab] = useState<"grid" | "heatmap" | "issues">("grid");
  const [overview, setOverview] = useState<Overview | null>(null);
  const [roster, setRoster] = useState<RosterView | null>(null);
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState<{ employeeId: number; date: string } | null>(null);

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

  const generate = async () => {
    setBusy(true);
    const r = await fetch("/api/roster", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ month }),
    }).then((x) => x.json());
    setRoster(r);
    setBusy(false);
  };

  const publish = async () => {
    setBusy(true);
    await fetch("/api/roster", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ month, status: "PUBLISHED" }),
    });
    await load(month);
    setBusy(false);
  };

  const editEntry = async (employeeId: number, date: string, patch: Partial<Entry>) => {
    if (!roster?.roster) return;
    setBusy(true);
    const r = await fetch("/api/roster/entry", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ rosterId: roster.roster.id, employeeId, date, patch }),
    }).then((x) => x.json());
    setRoster(r);
    setBusy(false);
  };

  const applyFix = async (fix: NonNullable<Issue["suggestedFixes"][number]>) => {
    if (!roster?.roster || fix.employeeId === undefined || !fix.date || fix.brandProcessId === undefined) return;
    setBusy(true);
    const r = await fetch("/api/roster/apply-fix", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ rosterId: roster.roster.id, employeeId: fix.employeeId, date: fix.date, brandProcessId: fix.brandProcessId }),
    }).then((x) => x.json());
    setRoster(r);
    setBusy(false);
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
            <button key={t} onClick={() => setTab(t)}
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
                    return (
                      <td key={d} className="p-0.5">
                        <button
                          onClick={() => setSelected(isSel ? null : { employeeId: emp.id, date: d })}
                          title={e ? `${e.status} ${e.note ?? ""} ${brandLabel(e.brandProcessId ?? e.coveringBrandProcessId)}` : "no entry"}
                          className={`w-8 h-8 rounded text-[10px] font-medium ${e ? STATUS_STYLE[e.status] : "bg-neutral-50 text-neutral-300"} ${isSel ? "ring-2 ring-blue-500" : ""}`}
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
  if (!roster || !overview) return <div className="text-neutral-500">No roster</div>;
  const dates = daysOfMonth(roster.roster!.month);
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
