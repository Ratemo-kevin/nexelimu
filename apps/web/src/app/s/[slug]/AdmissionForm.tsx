"use client";

import { useState, useTransition } from "react";
import { admitStudentAction } from "./actions";

type StreamOption = { id: string; gradeLevel: string; streamName: string };

export function AdmissionForm({
  slug,
  schoolId,
  nextAdmissionSeq,
  streams,
}: {
  slug: string;
  schoolId: string;
  nextAdmissionSeq: number;
  streams: StreamOption[];
}) {
  const [isPending, startTransition] = useTransition();
  const [statusMsg, setStatusMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [fields, setFields] = useState({
    firstName: "",
    middleName: "",
    lastName: "",
    gender: "MALE",
    streamId: "",
    boardingType: "BOARDING",
    birthCertEntryNo: "",
    kemisUli: "",
    knecAssessmentNo: "",
    seniorPathway: "UNASSIGNED",
    guardianName: "",
    guardianPhone: "",
  });

  function update(key: keyof typeof fields, val: string) {
    setFields((prev) => ({ ...prev, [key]: val }));
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setStatusMsg(null);
    const fd = new FormData();
    Object.entries(fields).forEach(([k, v]) => fd.append(k, v));

    startTransition(async () => {
      try {
        await admitStudentAction(slug, schoolId, fd);
        setStatusMsg({ type: "ok", text: `Admitted ${fields.firstName} ${fields.lastName} successfully!` });
        setFields({
          firstName: "",
          middleName: "",
          lastName: "",
          gender: "MALE",
          streamId: fields.streamId,
          boardingType: "BOARDING",
          birthCertEntryNo: "",
          kemisUli: "",
          knecAssessmentNo: "",
          seniorPathway: "UNASSIGNED",
          guardianName: "",
          guardianPhone: "",
        });
      } catch (err: unknown) {
        setStatusMsg({
          type: "err",
          text: err instanceof Error ? err.message : "Failed to admit learner. Your inputs are preserved.",
        });
      }
    });
  }

  return (
    <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-3 gap-3">
      <input value={fields.firstName} onChange={(e) => update("firstName", e.target.value)} required placeholder="First Name *" className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm" />
      <input value={fields.middleName} onChange={(e) => update("middleName", e.target.value)} placeholder="Middle Name" className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm" />
      <input value={fields.lastName} onChange={(e) => update("lastName", e.target.value)} required placeholder="Surname *" className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm" />
      <select value={fields.gender} onChange={(e) => update("gender", e.target.value)} className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm">
        <option value="MALE">Male</option>
        <option value="FEMALE">Female</option>
      </select>
      <select value={fields.streamId} onChange={(e) => update("streamId", e.target.value)} className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm">
        <option value="">-- Assign Stream --</option>
        {streams.map((st) => (
          <option key={st.id} value={st.id}>{st.gradeLevel} {st.streamName}</option>
        ))}
      </select>
      <select value={fields.boardingType} onChange={(e) => update("boardingType", e.target.value)} className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm">
        <option value="BOARDING">Boarding</option>
        <option value="DAY">Day Scholar</option>
      </select>
      <input value={fields.birthCertEntryNo} onChange={(e) => update("birthCertEntryNo", e.target.value)} placeholder="Birth Cert Entry No. (10 digits)" className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm" />
      <input value={fields.kemisUli} onChange={(e) => update("kemisUli", e.target.value)} placeholder="KEMIS ULI / UPI" className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm" />
      <input value={fields.knecAssessmentNo} onChange={(e) => update("knecAssessmentNo", e.target.value)} placeholder="KNEC Assessment No. (KPSEA/KJSEA)" className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm" />
      <select value={fields.seniorPathway} onChange={(e) => update("seniorPathway", e.target.value)} className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm">
        <option value="UNASSIGNED">Senior Pathway (If Grade 10+)</option>
        <option value="STEM">STEM</option>
        <option value="SOCIAL_SCIENCES">Social Sciences</option>
        <option value="ARTS_SPORTS">Arts &amp; Sports Science</option>
      </select>
      <input value={fields.guardianName} onChange={(e) => update("guardianName", e.target.value)} placeholder="Parent/Guardian Full Name" className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm" />
      <input value={fields.guardianPhone} onChange={(e) => update("guardianPhone", e.target.value)} placeholder="Guardian Phone (+2547...)" className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm" />

      <div className="md:col-span-3 flex items-center justify-between gap-4 pt-1">
        {statusMsg ? (
          <span className={`text-xs font-medium ${statusMsg.type === "ok" ? "text-emerald-400" : "text-rose-400"}`}>
            {statusMsg.text}
          </span>
        ) : <span />}
        <button type="submit" disabled={isPending} className="bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-semibold text-sm px-5 py-2.5 rounded-lg cursor-pointer">
          {isPending ? "Admitting..." : `+ Admit Learner (Next: ADM-${nextAdmissionSeq})`}
        </button>
      </div>
    </form>
  );
}
