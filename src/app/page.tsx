"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Navbar } from "@/components/Navbar";
import { Sidebar } from "@/components/Sidebar";
import { Stat } from "@/components/Stat";
import {
  TrendingUp,
  AlertCircle,
  AlertTriangle,
  Users,
  CheckCircle2,
  Zap,
} from "lucide-react";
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
  const router = useRouter();
  const [month, setMonth] = useState("2026-12");
  const [overview, setOverview] = useState<Overview | null>(null);
  const [roster, setRoster] = useState<RosterView | null>(null);
  const [busy, setBusy] = useState({ generate: false, publish: false, reset: false });
  const [sidebarOpen, setSidebarOpen] = useState(false);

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

  const handleMonthChange = (m: string) => {
    setMonth(m);
    load(m);
  };

  const generate = async () => {
    setBusy({ ...busy, generate: true });
    const r = await fetch("/api/roster", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ month }),
    }).then((x) => x.json());
    setRoster(r);
    setBusy({ ...busy, generate: false });
  };

  const publish = async () => {
    setBusy({ ...busy, publish: true });
    await fetch("/api/roster", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ month, status: "PUBLISHED" }),
    });
    await load();
    setBusy({ ...busy, publish: false });
  };

  const resetDemo = async () => {
    if (!confirm("Reset demo data to initial sample state? This will clear all changes.")) return;
    setBusy({ ...busy, reset: true });
    try {
      const res = await fetch("/api/reset-demo", { method: "POST" }).then((x) => x.json());
      if (res.success) {
        alert("✅ Demo data reloaded successfully!");
        await load();
      } else {
        alert(`Error: ${res.error}`);
      }
    } catch (error) {
      alert(`Error: ${error}`);
    } finally {
      setBusy({ ...busy, reset: false });
    }
  };

  const errors = roster?.issues.filter((i) => i.severity === "ERROR") ?? [];
  const warnings = roster?.issues.filter((i) => i.severity === "WARNING") ?? [];
  const demanded = roster?.coverage.filter((c) => c.required > 0) ?? [];
  const met = demanded.filter((c) => c.covered >= c.required);
  const coveragePct = demanded.length ? Math.round((met.length / demanded.length) * 100) : 0;

  // Sunday-off fairness
  const sundayOffs = roster?.entries.filter((e) => e.status === "WEEKLY_OFF" && new Date(e.date + "T00:00Z").getUTCDay() === 0) ?? [];
  const workingEmployees = new Set(roster?.entries.map((e) => e.employeeId)).size || 1;
  const sundayFairness = workingEmployees > 0 ? (sundayOffs.length / workingEmployees).toFixed(1) : "0";
  const maxSundayOffs = Math.max(...Array.from(new Set(roster?.entries.map((e) => e.employeeId))).map((empId) => {
    return sundayOffs.filter((o) => o.employeeId === empId).length;
  }), 0);

  return (
    <div className="flex h-screen">
      <Sidebar errorCount={errors.length} isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <div className="flex-1 flex flex-col">
        <Navbar
          month={month}
          onMonthChange={handleMonthChange}
          status={roster?.roster?.status as "DRAFT" | "PUBLISHED" | null}
          version={roster?.roster?.version}
          errorCount={errors.length}
          onGenerate={generate}
          onPublish={publish}
          onExport={() => window.location.href = `/api/roster/export?month=${month}`}
          busyGenerate={busy.generate}
          busyPublish={busy.publish}
          canPublish={errors.length === 0}
        />

        <main className="flex-1 overflow-auto">
          <div className="max-w-7xl mx-auto px-6 py-8 space-y-8">
            {/* Status Hero */}
            <div className="bg-gradient-to-r from-indigo-50 to-blue-50 border border-indigo-200 rounded-xl p-8">
              <h1 className="text-4xl font-bold text-slate-900 mb-2">December 2026</h1>
              <div className="flex items-center gap-3 mb-4">
                {errors.length === 0 ? (
                  <span className="inline-flex items-center gap-2 text-emerald-700 font-semibold">
                    <CheckCircle2 size={20} />
                    Ready to publish ✓
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-2 text-red-700 font-semibold">
                    <AlertCircle size={20} />
                    {errors.length} errors block publishing
                  </span>
                )}
              </div>
              <p className="text-sm text-slate-600">
                {overview
                  ? `${overview.employees.length} employees · ${overview.brands.length} brands · ${overview.brandProcesses.length} processes · ${overview.holidays.length} holidays`
                  : "Loading…"}
              </p>
            </div>

            {/* KPI Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <Stat
                label="Coverage"
                value={`${coveragePct}%`}
                icon={<TrendingUp />}
                sub={`${met.length}/${demanded.length} demands met`}
                tone={coveragePct === 100 ? "good" : coveragePct >= 90 ? "ok" : "bad"}
                href="/roster?tab=heatmap"
              />
              <Stat
                label="Errors"
                value={errors.length}
                icon={<AlertCircle />}
                sub="hard constraints"
                tone={errors.length === 0 ? "good" : "bad"}
                href={errors.length > 0 ? "/roster?tab=issues&severity=error" : undefined}
              />
              <Stat
                label="Warnings"
                value={warnings.length}
                icon={<AlertTriangle />}
                sub="soft constraints"
                tone="warning"
                href={warnings.length > 0 ? "/roster?tab=issues&severity=warning" : undefined}
              />
              <Stat
                label="Sunday Fairness"
                value={`${sundayFairness}/${maxSundayOffs}`}
                icon={<Users />}
                sub={`avg / max per person`}
                tone="ok"
              />
            </div>

            {/* Top Issues & Next Steps & Coverage */}
            <div className="grid md:grid-cols-3 gap-6">
              {/* Mini Coverage Heatmap */}
              <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
                <div className="flex items-center gap-2 mb-4">
                  <TrendingUp size={20} className="text-blue-600" />
                  <h2 className="text-lg font-semibold">Coverage by Day</h2>
                </div>
                <div className="space-y-2">
                  {roster?.coverage?.slice(0, 5).map((c, i) => {
                    const pct = c.required > 0 ? Math.round((c.covered / c.required) * 100) : 100;
                    const tone = c.required === 0 ? "bg-gray-100" : pct >= 100 ? "bg-emerald-500" : pct >= 80 ? "bg-amber-500" : "bg-red-500";
                    return (
                      <div key={i} className="flex items-center gap-2 text-xs">
                        <div className="w-14 font-mono">{c.date.slice(-2)}</div>
                        <div className="flex-1 bg-gray-200 rounded h-2 overflow-hidden">
                          <div
                            className={`h-full ${tone}`}
                            style={{ width: `${Math.min(pct, 100)}%` }}
                          />
                        </div>
                        <div className="w-10 text-right">{c.covered}/{c.required}</div>
                      </div>
                    );
                  })}
                </div>
                <Link href="/roster?tab=heatmap" className="text-xs text-blue-600 hover:underline font-medium mt-4 block">
                  View full heatmap →
                </Link>
              </div>

              {/* Top 5 Issues */}
              <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
                <div className="flex items-center gap-2 mb-4">
                  <AlertCircle size={20} className="text-red-600" />
                  <h2 className="text-lg font-semibold">Issues Needing Attention</h2>
                </div>
                {errors.length > 0 ? (
                  <div className="space-y-3">
                    {errors.slice(0, 5).map((e, i) => (
                      <div key={i} className="border-l-4 border-red-600 bg-red-50 p-3 rounded">
                        <div className="text-xs font-mono text-red-700 uppercase tracking-wide">{e.type}</div>
                        {e.date && <div className="text-sm font-medium text-slate-900 mt-1">{e.date}</div>}
                        <div className="text-sm text-slate-700 mt-1">{e.message}</div>
                      </div>
                    ))}
                    {errors.length > 5 && (
                      <Link href="/roster?tab=issues" className="text-sm text-indigo-600 hover:underline font-medium">
                        View all {errors.length} issues →
                      </Link>
                    )}
                  </div>
                ) : (
                  <div className="text-center py-8">
                    <CheckCircle2 size={48} className="mx-auto text-emerald-500 mb-2" />
                    <p className="text-slate-600">No issues · All constraints satisfied</p>
                  </div>
                )}
              </div>

              {/* Quick Actions */}
              <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-3">
                <h2 className="text-lg font-semibold mb-4">Quick Actions</h2>
                <button
                  onClick={() => router.push("/changes")}
                  className="w-full px-4 py-3 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-lg text-indigo-700 font-medium transition-colors text-sm"
                >
                  🚀 Run GlowSkin Demo
                </button>
                <button
                  onClick={() => router.push("/roster?tab=grid")}
                  className="w-full px-4 py-3 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg text-blue-700 font-medium transition-colors text-sm"
                >
                  📋 View Full Roster
                </button>
                <button
                  onClick={() => router.push("/data")}
                  className="w-full px-4 py-3 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg text-slate-700 font-medium transition-colors text-sm"
                >
                  ⚙️ Manage Data
                </button>
                <button
                  onClick={resetDemo}
                  disabled={busy.reset}
                  className="w-full px-4 py-3 bg-orange-50 hover:bg-orange-100 border border-orange-200 rounded-lg text-orange-700 font-medium transition-colors text-sm disabled:opacity-50"
                >
                  {busy.reset ? "🔄 Resetting..." : "🔄 Reset Demo"}
                </button>
              </div>
            </div>

            {/* Leaves List */}
            <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
              <h2 className="text-lg font-semibold mb-4">Leaves This Month</h2>
              {overview?.leaves && overview.leaves.length > 0 ? (
                <div className="space-y-2">
                  {overview.leaves.slice(0, 10).map((l, i) => (
                    <div key={i} className="flex items-center gap-3 p-3 bg-slate-50 rounded-lg text-sm">
                      <div className="w-8 h-8 bg-indigo-100 rounded-full flex items-center justify-center text-xs font-bold text-indigo-700">
                        {l.employee.name.split(" ").map((n) => n[0]).join("")}
                      </div>
                      <div className="flex-1">
                        <div className="font-medium">{l.employee.name}</div>
                        <div className="text-xs text-slate-500">{l.date}</div>
                      </div>
                      <span className="px-2 py-1 bg-amber-100 text-amber-700 rounded text-xs font-semibold">
                        {l.type}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8 text-slate-500">
                  No leaves scheduled for this month
                </div>
              )}
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
