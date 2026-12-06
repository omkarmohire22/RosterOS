import { ReactNode } from "react";

interface StatProps {
  label: string;
  value: string | number;
  icon?: ReactNode;
  sub?: string;
  tone?: "good" | "ok" | "warning" | "bad";
  onClick?: () => void;
  href?: string;
}

export function Stat({ label, value, icon, sub, tone = "ok", onClick, href }: StatProps) {
  const bgColor = {
    good: "bg-emerald-50 border-emerald-200",
    ok: "bg-blue-50 border-blue-200",
    warning: "bg-amber-50 border-amber-200",
    bad: "bg-red-50 border-red-200",
  }[tone];

  const textColor = {
    good: "text-emerald-900",
    ok: "text-blue-900",
    warning: "text-amber-900",
    bad: "text-red-900",
  }[tone];

  const valueColor = {
    good: "text-emerald-600",
    ok: "text-blue-600",
    warning: "text-amber-600",
    bad: "text-red-600",
  }[tone];

  const iconColor = {
    good: "text-emerald-400",
    ok: "text-blue-400",
    warning: "text-amber-400",
    bad: "text-red-400",
  }[tone];

  const content = (
    <div className={`p-6 rounded-xl border ${bgColor} ${onClick || href ? "cursor-pointer hover:shadow-md hover:scale-105 transition-all" : ""}`}>
      <div className="flex items-start justify-between mb-3">
        <h3 className={`font-medium text-sm ${textColor}`}>{label}</h3>
        {icon && <div className={`text-2xl ${iconColor}`}>{icon}</div>}
      </div>
      <div className={`text-3xl font-bold ${valueColor} mb-1`}>{value}</div>
      {sub && <p className={`text-xs ${textColor} opacity-70`}>{sub}</p>}
    </div>
  );

  if (href) {
    return <a href={href}>{content}</a>;
  }

  if (onClick) {
    return <div onClick={onClick}>{content}</div>;
  }

  return content;
}
