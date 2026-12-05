"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

type Overview = {
  pods: unknown[];
  employees: { id: number; name: string; isFloat: boolean; role: string; pod: { name: string }; leadsPod: { name: string } | null }[];
  brands: unknown[];
  processes: unknown[];
  brandProcesses: { id: number; brand: { name: string }; process: { name: string }; calendarType: string; minStaffDefault: number; minStaffOverrides: string }[];
  assignments: unknown[];
  holidays: { date: string; name: string }[];
  leaves: { date: string; type: string; employee: { name: string } }[];
};

type RosterView = {
  roster: { id: number; month: string; status: string; version: number } | null;
  entries: { employeeId: number; date: string; status: string }[];
  issues: { type: string; severity: string; date: string | null; message: string }[];
  coverage: { date: string; brandProcessId: number; required: number; covered: number }[];
};

export default function Dashboard() {
  const [month, setMonth] = useState("2026-12");
  const [overview, setOverview] = useState<Overview | null>(null);
  const [roster, setRoster] = useState<RosterView | null>(null);
  const [busy, setBusy] = useState(false);

  const load = async (m = month) => {
    const [o, r] = await Promise.all([
      fetch("/api/overview").then((x) => x.json()),
      fetch(`/api/roster?month=${m}`).then((x) => x.json()),
    ]);
    setOverview(o);
    setRoster(r);
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
    await load();
    setBusy(false);
  };

  const errors = roster?.issues.filter((i) => i.severity === "ERROR") ?? [];
  const warnings = roster?.issues.filter((i) => i.severity === "WARNING") ?? [];
  const demanded = roster?.coverage.filter((c) => c.required > 0) ?? [];
  const met = demanded.filter((c) => c.covered >= c.required);
  const coveragePct = demanded.length ? Math.round((met.length / demanded.length) * 100) : 0;

  // Sunday-off fairness: spread of weekly offs that fall on Sundays
  const sundayOffs = roster?.entries.filter((e) => e.status === "WEEKLY_OFF" && new Date(e.date + "T00:00Z").getUTCDay() === 0) ?? [];
  const workingEmployees = new Set(roster?.entries.map((e) => e.employeeId)).size || 1;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end gap-3">
        <div>
          <h1 className="text-2xl font-bold">Dashboard</h1>
          <p className="text-sm text-neutral-500">
            {overview
              ? `${overview.employees.length} employees · ${overview.brands.length} brands · ${overview.brandProcesses.length} brand-processes · ${overview.holidays.length} holidays`
              : "Loading…"}
          </p>
        </div>
        <div className="flex items-center gap-2 ml-auto">
          <input
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="border rounded-md px-3 py-2 text-sm"
          />
          <button
            onClick={generate}
            disabled={busy}
            className="bg-blue-600 text-white px-4 py-2 rounded-md text-sm font-medium hover:bg-blue-700 disabled:opacity-50"
          >
            {busy ? "Generating…" : roster?.roster ? "Regenerate" : "Generate Roster"}
          </button>
          {roster?.roster && (
            <button
              onClick={publish}
              disabled={busy || roster.roster.status === "PUBLISHED"}
              className="bg-emerald-600 text-white px-4 py-2 rounded-md text-sm font-medium hover:bg-emerald-700 disabled:opacity-50"
            >
              {roster.roster.status === "PUBLISHED" ? "Published" : "Publish"}
            </button>
          )}
          {roster?.roster && (
            <a
              href={`/api/roster/export?month=${month}`}
              className="border px-4 py-2 rounded-md text-sm hover:bg-neutral-50"
            >
              CSV
            </a>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Stat label="Coverage" value={`${coveragePct}%`} sub={`${met.length}/${demanded.length} demands met`} tone={coveragePct === 100 ? "good" : coveragePct >= 90 ? "ok" : "bad"} />
        <Stat label="Errors" value={errors.length} sub="hard constraint violations" tone={errors.length === 0 ? "good" : "bad"} />
        <Stat label="Warnings" value={warnings.length} sub="soft constraint notes" tone="ok" />
        <Stat label="Sunday offs" value={`${sundayOffs.length}/${workingEmployees}`} sub="offs falling on Sundays this month" tone="ok" />
      </div>

      {roster?.roster ? (
        <div className="flex items-center gap-3 text-sm">
          <span className="px-2 py-1 rounded-full text-xs font-semibold bg-amber-100 text-amber-800">
            {roster.roster.status} · v{roster.roster.version}
          </span>
          <span className="text-neutral-500">
            {roster.entries.length} roster cells · validator re-runs on every read
          </span>
          <Link href="/roster" className="text-blue-600 hover:underline">
            Open the roster grid →
          </Link>
        </div>
      ) : (
        <div className="border rounded-lg p-8 text-center text-neutral-500">
          No roster for {month} yet. Click <b>Generate Roster</b> to run the engine.
        </div>
      )}

      {errors.length > 0 && (
        <div className="border border-red-200 bg-red-50 rounded-lg p-4">
          <h2 className="font-semibold text-red-800 mb-2">Hard conflicts (must fix before publishing)</h2>
          <ul className="text-sm space-y-1">
            {errors.slice(0, 8).map((e, i) => (
              <li key={i}>
                <span className="font-mono text-xs bg-white px-1.5 py-0.5 rounded border">{e.type}</span>{" "}
                {e.date && <b>{e.date}</b>} {e.message}
              </li>
            ))}
            {errors.length > 8 && <li className="text-neutral-500">…and {errors.length - 8} more in the issues panel</li>}
          </ul>
        </div>
      )}

      <div className="grid md:grid-cols-3 gap-4 text-sm">
        <Card title="Seed scenarios">
          <ul className="space-y-1 list-disc pl-4">
            <li><b>GlowSkin</b> — sole resource, 3 processes, 365 days</li>
            <li><b>UrbanKicks</b> — 3 employees, one process each</li>
            <li><b>FreshBowl</b> — shared CS, 2 staff on weekends</li>
            <li><b>PureHome</b> — single, Mon-Sat, holidays off</li>
            <li><b>NovaWear</b> — CS 365 + ACC Mon-Fri</li>
          </ul>
        </Card>
        <Card title="Leaves this month">
          <ul className="space-y-1">
            {overview?.leaves.slice(0, 8).map((l, i) => (
              <li key={i}>{l.date} · {l.employee.name} · {l.type}</li>
            ))}
          </ul>
        </Card>
        <Card title="Next steps">
          <ul className="space-y-1 list-disc pl-4">
            <li><Link className="text-blue-600 hover:underline" href="/data">Manage employees, brands, rules</Link></li>
            <li><Link className="text-blue-600 hover:underline" href="/roster">Explore 5 views + heatmap</Link></li>
            <li><Link className="text-blue-600 hover:underline" href="/changes">Run the change scenario</Link></li>
          </ul>
        </Card>
      </div>
    </div>
  );
}

function Stat({ label, value, sub, tone }: { label: string; value: string | number; sub: string; tone: "good" | "ok" | "bad" }) {
  const cls = tone === "good" ? "text-emerald-600" : tone === "bad" ? "text-red-600" : "text-amber-600";
  return (
    <div className="border rounded-lg bg-white p-4">
      <div className="text-xs uppercase tracking-wide text-neutral-400">{label}</div>
      <div className={`text-2xl font-bold ${cls}`}>{value}</div>
      <div className="text-xs text-neutral-500">{sub}</div>
    </div>
  );
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="border rounded-lg bg-white p-4">
      <h2 className="font-semibold mb-2">{title}</h2>
      {children}
    </div>
  );
}
