"use client";

import { useEffect, useState, useCallback } from "react";
import { Navbar } from "@/components/Navbar";
import { Sidebar } from "@/components/Sidebar";

type Row = Record<string, unknown>;
type Overview = {
  pods: Row[];
  employees: Row[];
  brands: Row[];
  processes: Row[];
  brandProcesses: Row[];
  assignments: Row[];
  holidays: Row[];
  leaves: Row[];
};

const TABS = ["employees", "pods", "brands", "processes", "brandProcesses", "assignments", "holidays", "leaves"] as const;
type Tab = (typeof TABS)[number];

const CALENDARS = ["ALWAYS_365", "DAILY_EXCEPT_HOLIDAYS", "NO_SUNDAY", "MON_TO_FRI"];
const DAYS = ["", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY"];
const LEAVE_TYPES = ["PLANNED", "COMP_OFF", "SICK"];

export default function DataPage() {
  const [tab, setTab] = useState<Tab>("employees");
  const [data, setData] = useState<Overview | null>(null);
  const [msg, setMsg] = useState("");

  const load = useCallback(async () => {
    setData(await fetch("/api/overview").then((r) => r.json()));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const crud = async (entity: string, action: string, payload: unknown) => {
    const res = await fetch(`/api/${entity === "assignments" ? "assignments" : `crud/${entity}`}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const j = await res.json();
    if (!res.ok) setMsg(`Error: ${j.error}`);
    else setMsg(action === "delete" ? "Deleted" : "Saved");
    await load();
    setTimeout(() => setMsg(""), 2500);
  };

  if (!data) return <div className="text-neutral-500">Loading…</div>;

  return (
    <div className="flex h-screen">
      <Sidebar errorCount={0} />
      <div className="flex-1 flex flex-col">
        <Navbar
          month="2026-12"
          onMonthChange={() => {}}
          status={null}
          version={1}
          errorCount={0}
          onGenerate={() => {}}
          onPublish={() => {}}
          onExport={() => {}}
          busyGenerate={false}
          busyPublish={false}
          canPublish={true}
        />
        <main className="flex-1 overflow-auto">
          <div className="max-w-7xl mx-auto px-6 py-8">
            <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Data Management</h1>
        <p className="text-sm text-neutral-500">
          Everything is configuration — new brands, rules, and calendars need no code changes.
        </p>
      </div>

      <div className="flex flex-wrap gap-1">
        {TABS.map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-3 py-1.5 rounded-md text-sm ${tab === t ? "bg-blue-600 text-white" : "bg-white border hover:bg-neutral-50"}`}
          >
            {t === "brandProcesses" ? "brand-processes (rules)" : t}
          </button>
        ))}
      </div>
      {msg && <div className="text-sm bg-neutral-100 rounded px-3 py-2 w-fit">{msg}</div>}

      {tab === "employees" && <EmployeesTab data={data} crud={crud} />}
      {tab === "pods" && <PodsTab data={data} crud={crud} />}
      {tab === "brands" && <SimpleTab entity="brands" rows={data.brands} fields={[{ k: "name", label: "Name" }]} crud={crud} />}
      {tab === "processes" && <SimpleTab entity="processes" rows={data.processes} fields={[{ k: "name", label: "Name" }]} crud={crud} />}
      {tab === "brandProcesses" && <BPTab data={data} crud={crud} />}
      {tab === "assignments" && <AssignmentsTab data={data} crud={crud} />}
      {tab === "holidays" && <HolidaysTab rows={data.holidays} crud={crud} />}
      {tab === "leaves" && <LeavesTab data={data} crud={crud} />}
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}

type Crud = (entity: string, action: string, payload: unknown) => Promise<void>;

const input = "border rounded-md px-2 py-1.5 text-sm";
const btn = "bg-blue-600 text-white px-3 py-1.5 rounded-md text-sm hover:bg-blue-700";
const del = "text-red-600 hover:underline text-xs";

function EmployeesTab({ data, crud }: { data: Overview; crud: Crud }) {
  const [f, setF] = useState({ name: "", podId: 0, role: "Executive", isFloat: false, preferredOffDay: "" });
  const pods = data.pods as { id: number; name: string }[];
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2 items-end bg-white border rounded-lg p-3">
        <input className={input} placeholder="Name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
        <select className={input} value={f.podId} onChange={(e) => setF({ ...f, podId: +e.target.value })}>
          {pods.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
        <input className={input} placeholder="Role" value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })} />
        <select className={input} value={f.preferredOffDay} onChange={(e) => setF({ ...f, preferredOffDay: e.target.value })}>
          {DAYS.map((d, i) => <option key={d} value={i ? i - 1 : ""}>{d ? `Prefers ${d} off` : "No preferred off day"}</option>)}
        </select>
        <label className="text-sm flex items-center gap-1">
          <input type="checkbox" checked={f.isFloat} onChange={(e) => setF({ ...f, isFloat: e.target.checked })} /> float
        </label>
        <button
          className={btn}
          onClick={() =>
            crud("employees", "create", {
              data: {
                name: f.name,
                podId: f.podId,
                role: f.role,
                isFloat: f.isFloat,
                preferredOffDay: f.preferredOffDay === "" ? null : +f.preferredOffDay,
                isActive: true,
              },
            }).then(() => setF({ ...f, name: "" }))
          }
        >
          Add employee
        </button>
      </div>
      <Table
        headers={["ID", "Name", "Pod", "Role", "Float", "Pref off", "Active"]}
        rows={(data.employees as Row[]).map((e) => [
          String(e.id),
          String(e.name),
          String((e.pod as { name: string })?.name ?? ""),
          String(e.role),
          e.isFloat ? "yes" : "",
          e.preferredOffDay !== null && e.preferredOffDay !== undefined ? DAYS[Number(e.preferredOffDay) + 1] : "",
          e.isActive ? "yes" : "no",
        ])}
        onDelete={(i) => crud("employees", "delete", { id: (data.employees as { id: number }[])[i].id })}
      />
    </div>
  );
}

function PodsTab({ data, crud }: { data: Overview; crud: Crud }) {
  const [name, setName] = useState("");
  const employees = data.employees as { id: number; name: string }[];
  const pods = data.pods as { id: number; name: string; leadEmployeeId: number | null }[];
  const [lead, setLead] = useState<number | "">("");
  return (
    <div className="space-y-3">
      <div className="flex gap-2 items-end bg-white border rounded-lg p-3">
        <input className={input} placeholder="Pod name" value={name} onChange={(e) => setName(e.target.value)} />
        <select className={input} value={lead} onChange={(e) => setLead(e.target.value ? +e.target.value : "")}>
          <option value="">Lead: none</option>
          {employees.map((e) => <option key={e.id} value={e.id}>Lead: {e.name}</option>)}
        </select>
        <button className={btn} onClick={() => crud("pods", "create", { data: { name, leadEmployeeId: lead || null } }).then(() => setName(""))}>
          Add pod
        </button>
      </div>
      <Table
        headers={["ID", "Name", "Lead"]}
        rows={pods.map((p) => [
          String(p.id),
          p.name,
          employees.find((e) => e.id === p.leadEmployeeId)?.name ?? "",
        ])}
        onDelete={(i) => crud("pods", "delete", { id: pods[i].id })}
      />
    </div>
  );
}

function SimpleTab({
  entity,
  rows,
  fields,
  crud,
}: {
  entity: string;
  rows: Row[];
  fields: { k: string; label: string }[];
  crud: Crud;
}) {
  const [vals, setVals] = useState<Record<string, string>>({});
  return (
    <div className="space-y-3">
      <div className="flex gap-2 items-end bg-white border rounded-lg p-3">
        {fields.map((fl) => (
          <input
            key={fl.k}
            className={input}
            placeholder={fl.label}
            value={vals[fl.k] ?? ""}
            onChange={(e) => setVals({ ...vals, [fl.k]: e.target.value })}
          />
        ))}
        <button className={btn} onClick={() => crud(entity, "create", { data: vals }).then(() => setVals({}))}>
          Add
        </button>
      </div>
      <Table
        headers={["ID", ...fields.map((f) => f.label)]}
        rows={rows.map((r) => [String(r.id), ...fields.map((f) => String(r[f.k] ?? ""))])}
        onDelete={(i) => crud(entity, "delete", { id: (rows as { id: number }[])[i].id })}
      />
    </div>
  );
}

function BPTab({ data, crud }: { data: Overview; crud: Crud }) {
  const brands = data.brands as { id: number; name: string }[];
  const processes = data.processes as { id: number; name: string }[];
  const bps = data.brandProcesses as {
    id: number;
    brandId: number;
    processId: number;
    calendarType: string;
    minStaffDefault: number;
    minStaffOverrides: string;
    brand: { name: string };
    process: { name: string };
  }[];
  const [f, setF] = useState({ brandId: 0, processId: 0, calendarType: "DAILY_EXCEPT_HOLIDAYS", minStaffDefault: 1, overrides: "{}" });

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2 items-end bg-white border rounded-lg p-3">
        <select className={input} value={f.brandId} onChange={(e) => setF({ ...f, brandId: +e.target.value })}>
          {brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
        </select>
        <select className={input} value={f.processId} onChange={(e) => setF({ ...f, processId: +e.target.value })}>
          {processes.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
        <select className={input} value={f.calendarType} onChange={(e) => setF({ ...f, calendarType: e.target.value })}>
          {CALENDARS.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <input className={input + " w-20"} type="number" min={1} value={f.minStaffDefault} onChange={(e) => setF({ ...f, minStaffDefault: +e.target.value })} title="min staff (default)" />
        <input className={input + " w-48"} value={f.overrides} onChange={(e) => setF({ ...f, overrides: e.target.value })} title='min staff overrides, e.g. {"SUNDAY":2}' placeholder='{"SUNDAY":2}' />
        <button
          className={btn}
          onClick={() =>
            crud("brandProcesses", "create", {
              data: {
                brandId: f.brandId,
                processId: f.processId,
                calendarType: f.calendarType,
                minStaffDefault: f.minStaffDefault,
                minStaffOverrides: f.overrides,
              },
            })
          }
        >
          Add rule
        </button>
      </div>
      <Table
        headers={["ID", "Brand", "Process", "Calendar", "Min staff", "Overrides", ""]}
        rows={bps.map((bp) => [
          String(bp.id),
          bp.brand.name,
          bp.process.name,
          bp.calendarType,
          String(bp.minStaffDefault),
          bp.minStaffOverrides,
        ])}
        onDelete={(i) => crud("brandProcesses", "delete", { id: bps[i].id })}
        extra={(i) => (
          <button
            className={del}
            onClick={() =>
              crud("brandProcesses", "update", {
                id: bps[i].id,
                data: { minStaffDefault: bps[i].minStaffDefault + 1 },
              })
            }
          >
            +1 staff
          </button>
        )}
      />
    </div>
  );
}

function AssignmentsTab({ data, crud }: { data: Overview; crud: Crud }) {
  const employees = data.employees as { id: number; name: string }[];
  const bps = data.brandProcesses as { id: number; brand: { name: string }; process: { name: string } }[];
  const rows = data.assignments as { employeeId: number; brandProcessId: number; isPrimary: boolean }[];
  const [f, setF] = useState({ employeeId: 0, brandProcessId: 0, isPrimary: true });
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2 items-end bg-white border rounded-lg p-3">
        <select className={input} value={f.employeeId} onChange={(e) => setF({ ...f, employeeId: +e.target.value })}>
          {employees.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
        </select>
        <select className={input} value={f.brandProcessId} onChange={(e) => setF({ ...f, brandProcessId: +e.target.value })}>
          {bps.map((b) => <option key={b.id} value={b.id}>{b.brand.name} — {b.process.name}</option>)}
        </select>
        <label className="text-sm flex items-center gap-1">
          <input type="checkbox" checked={f.isPrimary} onChange={(e) => setF({ ...f, isPrimary: e.target.checked })} /> primary
        </label>
        <button className={btn} onClick={() => crud("assignments", "create", { data: { ...f, isPrimary: f.isPrimary } })}>
          Assign
        </button>
      </div>
      <Table
        headers={["Employee", "Brand — Process", "Primary"]}
        rows={rows.map((a) => {
          const bp = bps.find((b) => b.id === a.brandProcessId);
          const emp = employees.find((e) => e.id === a.employeeId);
          return [emp?.name ?? a.employeeId, bp ? `${bp.brand.name} — ${bp.process.name}` : "", a.isPrimary ? "yes" : "no"];
        })}
        onDelete={(i) => crud("assignments", "delete", { data: rows[i] })}
      />
    </div>
  );
}

function HolidaysTab({ rows, crud }: { rows: Row[]; crud: Crud }) {
  const [f, setF] = useState({ date: "", name: "" });
  return (
    <div className="space-y-3">
      <div className="flex gap-2 items-end bg-white border rounded-lg p-3">
        <input className={input} type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} />
        <input className={input} placeholder="Holiday name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
        <button className={btn} onClick={() => crud("holidays", "create", { data: f }).then(() => setF({ date: "", name: "" }))}>
          Add holiday
        </button>
      </div>
      <Table
        headers={["Date", "Name"]}
        rows={rows.map((r) => [String(r.date), String(r.name)])}
        onDelete={(i) => crud("holidays", "delete", { id: String(rows[i].date) })}
      />
    </div>
  );
}

function LeavesTab({ data, crud }: { data: Overview; crud: Crud }) {
  const employees = data.employees as { id: number; name: string }[];
  const rows = data.leaves as { id: number; date: string; type: string; status: string; reason: string | null; employeeId: number; employee: { name: string } }[];
  const [f, setF] = useState({ employeeId: 0, date: "", type: "PLANNED", reason: "" });
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2 items-end bg-white border rounded-lg p-3">
        <select className={input} value={f.employeeId} onChange={(e) => setF({ ...f, employeeId: +e.target.value })}>
          {employees.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
        </select>
        <input className={input} type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} />
        <select className={input} value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })}>
          {LEAVE_TYPES.map((t) => <option key={t}>{t}</option>)}
        </select>
        <input className={input} placeholder="Reason" value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })} />
        <button className={btn} onClick={() => crud("leaves", "create", { data: { ...f, status: "APPROVED" } })}>
          Add leave
        </button>
      </div>
      <Table
        headers={["Date", "Employee", "Type", "Status", "Reason"]}
        rows={rows.map((r) => [r.date, r.employee.name, r.type, r.status, r.reason ?? ""])}
        onDelete={(i) => crud("leaves", "delete", { id: rows[i].id })}
      />
    </div>
  );
}

function Table({
  headers,
  rows,
  onDelete,
  extra,
}: {
  headers: string[];
  rows: (string | number)[][];
  onDelete?: (i: number) => void;
  extra?: (i: number) => React.ReactNode;
}) {
  return (
    <div className="border rounded-lg bg-white overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="bg-neutral-100 text-left">
          <tr>
            {headers.map((h) => (
              <th key={h} className="px-3 py-2 font-medium">{h}</th>
            ))}
            {onDelete && <th className="px-3 py-2" />}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-t hover:bg-neutral-50">
              {r.map((c, j) => (
                <td key={j} className="px-3 py-1.5">{String(c)}</td>
              ))}
              {onDelete && (
                <td className="px-3 py-1.5 flex gap-2 items-center">
                  {extra?.(i)}
                  <button className={del} onClick={() => onDelete(i)}>
                    delete
                  </button>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
