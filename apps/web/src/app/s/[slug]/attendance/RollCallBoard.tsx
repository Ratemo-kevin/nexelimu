"use client";

import { useState, useTransition } from "react";
import { submitRollCallAction } from "./actions";

type StudentRow = {
  id: string;
  admissionNumber: string;
  firstName: string;
  lastName: string;
  guardianName?: string | null;
  guardianPhone?: string | null;
};

type ExistingRecord = {
  studentId: string;
  status: "PRESENT" | "ABSENT" | "LATE" | "EXCUSED_EXEAT" | "SICKBAY";
  note: string | null;
};

const STATUS_OPTIONS = [
  { key: "PRESENT", label: "Present", activeCls: "bg-emerald-500 text-slate-950 font-bold" },
  { key: "ABSENT", label: "Absent", activeCls: "bg-rose-500 text-white font-bold" },
  { key: "LATE", label: "Late", activeCls: "bg-amber-500 text-slate-950 font-bold" },
  { key: "EXCUSED_EXEAT", label: "Exeat", activeCls: "bg-indigo-500 text-white font-bold" },
  { key: "SICKBAY", label: "Sickbay", activeCls: "bg-cyan-500 text-slate-950 font-bold" },
] as const;

export function RollCallBoard({
  slug,
  schoolId,
  streamId,
  attendanceDate,
  sessionType,
  students,
  existingRecords,
}: {
  slug: string;
  schoolId: string;
  streamId: string;
  attendanceDate: string;
  sessionType: "MORNING" | "AFTERNOON" | "EVENING_PREP";
  students: StudentRow[];
  existingRecords: ExistingRecord[];
}) {
  const [isPending, startTransition] = useTransition();
  const [savedBanner, setSavedBanner] = useState(false);

  const [statuses, setStatuses] = useState<Record<string, "PRESENT" | "ABSENT" | "LATE" | "EXCUSED_EXEAT" | "SICKBAY">>(() => {
    const map: Record<string, "PRESENT" | "ABSENT" | "LATE" | "EXCUSED_EXEAT" | "SICKBAY"> = {};
    students.forEach((s) => {
      const found = existingRecords.find((r) => r.studentId === s.id);
      map[s.id] = found ? found.status : "PRESENT";
    });
    return map;
  });

  const [notes, setNotes] = useState<Record<string, string>>(() => {
    const map: Record<string, string> = {};
    existingRecords.forEach((r) => {
      if (r.note) map[r.studentId] = r.note;
    });
    return map;
  });

  if (students.length === 0) {
    return <p className="text-sm text-slate-400">No learners assigned to this stream yet.</p>;
  }

  function markAllPresent() {
    const next: typeof statuses = {};
    students.forEach((s) => { next[s.id] = "PRESENT"; });
    setStatuses(next);
  }

  function handleSubmit() {
    setSavedBanner(false);
    const nowIso = new Date().toISOString();
    const clientSyncId = `${streamId}_${attendanceDate}_${sessionType}_${Date.now()}`;
    const entries = students.map((s) => ({
      studentId: s.id,
      status: statuses[s.id] || "PRESENT",
      note: notes[s.id] || "",
      clientUpdatedAt: nowIso,
    }));

    startTransition(async () => {
      await submitRollCallAction({
        slug,
        schoolId,
        streamId,
        attendanceDate,
        sessionType,
        clientSyncId,
        entries,
      });
      setSavedBanner(true);
    });
  }

  const absentees = students.filter((s) => statuses[s.id] === "ABSENT" || statuses[s.id] === "LATE");

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-950 border border-slate-800 rounded-xl p-3.5">
        <div className="flex gap-4 text-xs">
          <span className="text-emerald-400 font-semibold">Present: {students.filter((s) => statuses[s.id] === "PRESENT").length}</span>
          <span className="text-rose-400 font-semibold">Absent: {students.filter((s) => statuses[s.id] === "ABSENT").length}</span>
          <span className="text-amber-400 font-semibold">Late: {students.filter((s) => statuses[s.id] === "LATE").length}</span>
          <span className="text-indigo-400 font-semibold">Exeat/Sickbay: {students.filter((s) => statuses[s.id] === "EXCUSED_EXEAT" || statuses[s.id] === "SICKBAY").length}</span>
        </div>
        <button type="button" onClick={markAllPresent} className="text-xs bg-slate-800 hover:bg-slate-700 text-slate-200 px-3 py-1.5 rounded-lg cursor-pointer">
          Reset All to Present
        </button>
      </div>

      <div className="divide-y divide-slate-800/70 border border-slate-800 rounded-xl overflow-hidden">
        {students.map((st) => (
          <div key={st.id} className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-slate-950/60 p-3.5">
            <div>
              <div className="font-semibold text-sm text-white">
                <span className="font-mono text-emerald-400 mr-2">{st.admissionNumber}</span>
                {st.firstName} {st.lastName}
              </div>
              {st.guardianPhone && (
                <div className="text-[11px] text-slate-400">Guardian: {st.guardianName} ({st.guardianPhone})</div>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {STATUS_OPTIONS.map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setStatuses((p) => ({ ...p, [st.id]: opt.key }))}
                  className={`text-xs px-2.5 py-1.5 rounded-lg transition cursor-pointer ${
                    statuses[st.id] === opt.key ? opt.activeCls : "bg-slate-900 border border-slate-800 text-slate-400 hover:text-white"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
              {statuses[st.id] !== "PRESENT" && (
                <input
                  value={notes[st.id] || ""}
                  onChange={(e) => setNotes((p) => ({ ...p, [st.id]: e.target.value }))}
                  placeholder="Reason / note..."
                  className="bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1 text-xs w-40"
                />
              )}
            </div>
          </div>
        ))}
      </div>

      <div className="flex items-center justify-between">
        {savedBanner ? (
          <span className="text-xs font-semibold text-emerald-400">✓ Roll call saved &amp; synced to database!</span>
        ) : <span />}
        <button type="button" disabled={isPending} onClick={handleSubmit} className="bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-bold text-sm px-6 py-2.5 rounded-xl cursor-pointer">
          {isPending ? "Submitting..." : "Submit Roll Call & Generate Absentee Report"}
        </button>
      </div>

      {absentees.length > 0 && (
        <div className="bg-rose-950/30 border border-rose-500/40 rounded-xl p-4 space-y-2">
          <h3 className="text-sm font-bold text-rose-300">Instant Absentee &amp; Late Summary ({absentees.length})</h3>
          <div className="space-y-1.5 text-xs">
            {absentees.map((a) => (
              <div key={a.id} className="flex flex-wrap justify-between bg-slate-950/80 border border-rose-500/20 rounded-lg px-3 py-2">
                <span>
                  <strong className="text-white">{a.firstName} {a.lastName}</strong> ({a.admissionNumber}) —{" "}
                  <span className="text-rose-400 font-semibold">{statuses[a.id]}</span>
                  {notes[a.id] ? ` (${notes[a.id]})` : ""}
                </span>
                <span className="font-mono text-slate-300">
                  {a.guardianPhone ? `Guardian: ${a.guardianName} • ${a.guardianPhone}` : "No guardian phone on file"}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
