"use client";
import { useState } from "react";

export function SuperAdminTabs({
  pendingCount,
  schoolsCount,
  pendingSection,
  schoolsSection,
  onboardSection,
  auditSection,
}: {
  pendingCount: number;
  schoolsCount: number;
  pendingSection: React.ReactNode;
  schoolsSection: React.ReactNode;
  onboardSection: React.ReactNode;
  auditSection: React.ReactNode;
}) {
  const [tab, setTab] = useState<"PENDING" | "SCHOOLS" | "ONBOARD" | "AUDIT">(pendingCount > 0 ? "PENDING" : "SCHOOLS");
  const tabs = [
    { id: "PENDING" as const, label: "Pending Applications", badge: pendingCount },
    { id: "SCHOOLS" as const, label: "Provisioned Schools", badge: schoolsCount },
    { id: "ONBOARD" as const, label: "+ Onboard School", badge: null },
    { id: "AUDIT" as const, label: "Audit Logs", badge: null },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2 border-b border-slate-800 pb-3">
        {tabs.map((t) => (
          <button key={t.id} type="button" onClick={() => setTab(t.id)} className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 cursor-pointer ${tab === t.id ? "bg-emerald-500 text-slate-950" : "bg-slate-900 border border-slate-800 text-slate-300"}`}>
            <span>{t.label}</span>
            {t.badge !== null && <span className={`px-2 py-0.5 rounded-full text-[11px] ${tab === t.id ? "bg-slate-950 text-emerald-400" : "bg-amber-500/20 text-amber-300"}`}>{t.badge}</span>}
          </button>
        ))}
      </div>
      {tab === "PENDING" && pendingSection}
      {tab === "SCHOOLS" && schoolsSection}
      {tab === "ONBOARD" && onboardSection}
      {tab === "AUDIT" && auditSection}
    </div>
  );
}
