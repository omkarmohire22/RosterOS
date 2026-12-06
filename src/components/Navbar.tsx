"use client";

import Link from "next/link";
import { useState } from "react";
import { Menu, X, Download } from "lucide-react";

interface NavbarProps {
  month: string;
  onMonthChange: (month: string) => void;
  status?: "DRAFT" | "PUBLISHED" | null;
  version?: number;
  errorCount?: number;
  onGenerate: () => void;
  onPublish: () => void;
  onExport: () => void;
  busyGenerate?: boolean;
  busyPublish?: boolean;
  canPublish?: boolean;
}

export function Navbar({
  month,
  onMonthChange,
  status = null,
  version = 1,
  errorCount = 0,
  onGenerate,
  onPublish,
  onExport,
  busyGenerate = false,
  busyPublish = false,
  canPublish = true,
}: NavbarProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const statusColor =
    errorCount > 0
      ? "bg-red-100 text-red-800"
      : status === "PUBLISHED"
        ? "bg-emerald-100 text-emerald-800"
        : "bg-blue-100 text-blue-800";

  const statusText =
    errorCount > 0 ? `${errorCount} errors` : status === "PUBLISHED" ? "Published" : "Draft";

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white shadow-sm">
      <div className="flex items-center justify-between px-4 py-3 h-16">
        {/* Mobile Menu Button */}
        <button
          onClick={() => setSidebarOpen(!sidebarOpen)}
          className="md:hidden p-1.5 hover:bg-slate-100 rounded-lg"
        >
          {sidebarOpen ? <X size={20} /> : <Menu size={20} />}
        </button>

        {/* Month Picker */}
        <div className="flex items-center gap-2 ml-2 md:ml-0">
          <input
            type="month"
            value={month}
            onChange={(e) => onMonthChange(e.target.value)}
            className="border border-slate-300 rounded-lg px-3 py-1.5 text-sm font-medium focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
          />

          {/* Status Badge */}
          {status && (
            <span className={`px-3 py-1 rounded-full text-xs font-semibold ${statusColor}`}>
              {statusText} {version && `v${version}`}
            </span>
          )}
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2 ml-auto">
          <button
            onClick={onGenerate}
            disabled={busyGenerate}
            className="hidden sm:inline px-3 py-1.5 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 disabled:opacity-50 transition-colors"
          >
            {busyGenerate ? "Generating…" : "Generate"}
          </button>

          {status && (
            <button
              onClick={onPublish}
              disabled={busyPublish || !canPublish}
              title={!canPublish ? "Resolve errors first" : ""}
              className="hidden sm:inline px-3 py-1.5 bg-emerald-600 text-white rounded-lg text-sm font-medium hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {busyPublish ? "Publishing…" : "Publish"}
            </button>
          )}

          <button
            onClick={onExport}
            className="hidden sm:inline p-1.5 border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
            title="Export to CSV"
          >
            <Download size={18} />
          </button>
        </div>
      </div>

      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && <div className="md:hidden fixed inset-0 bg-black/20 z-10" onClick={() => setSidebarOpen(false)} />}
    </header>
  );
}
