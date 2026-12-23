"use client";

import { useState, useTransition } from "react";
import { updateStreamAction, deleteStreamAction, updateStudentAction } from "./actions";

export type StreamItem = {
  id: string;
  gradeLevel: string;
  streamName: string;
  curriculum: "CBC" | "8_4_4";
};

export type StudentItem = {
  id: string;
  admissionNumber: string;
  firstName: string;
  middleName: string | null;
  lastName: string;
  streamId: string | null;
  boardingType: "DAY" | "BOARDING" | "MIXED";
  birthCertEntryNo: string | null;
  kemisUli: string | null;
  knecAssessmentNo: string | null;
  seniorPathway: "UNASSIGNED" | "STEM" | "SOCIAL_SCIENCES" | "ARTS_SPORTS";
  kemisStatus: "VALID" | "INVALID" | "PENDING_ULI";
  kemisValidationError: string | null;
};

export function StreamListEditor({
  slug,
  schoolId,
  streams,
}: {
  slug: string;
  schoolId: string;
  streams: StreamItem[];
}) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  return (
    <div className="pt-2 space-y-2">
      {streams.map((st) =>
        editingId === st.id ? (
          <form
            key={st.id}
            action={(fd) => {
              startTransition(async () => {
                await updateStreamAction(slug, schoolId, st.id, fd);
                setEditingId(null);
              });
            }}
            className="bg-slate-950 border border-indigo-500/50 rounded-lg p-2.5 space-y-2 text-xs"
          >
            <div className="grid grid-cols-2 gap-1.5">
              <input name="gradeLevel" defaultValue={st.gradeLevel} required className="bg-slate-900 border border-slate-700 rounded px-2 py-1" />
              <input name="streamName" defaultValue={st.streamName} required className="bg-slate-900 border border-slate-700 rounded px-2 py-1" />
            </div>
            <div className="flex items-center justify-between gap-2">
              <select name="curriculum" defaultValue={st.curriculum} className="bg-slate-900 border border-slate-700 rounded px-2 py-1">
                <option value="CBC">CBC</option>
                <option value="8_4_4">8-4-4</option>
              </select>
              <div className="flex gap-1.5">
                <button type="button" onClick={() => setEditingId(null)} className="px-2 py-1 text-slate-400 hover:text-white cursor-pointer">Cancel</button>
                <button type="submit" disabled={isPending} className="bg-emerald-500 text-slate-950 font-semibold px-2.5 py-1 rounded cursor-pointer">Save</button>
              </div>
            </div>
          </form>
        ) : (
          <div key={st.id} className="flex items-center justify-between bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs">
            <div>
              <span className="font-semibold text-white">{st.gradeLevel} {st.streamName}</span>
              <span className="text-indigo-400 ml-2">({st.curriculum})</span>
            </div>
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => setEditingId(st.id)} className="text-slate-400 hover:text-emerald-400 cursor-pointer">Edit</button>
              <button
                type="button"
                disabled={isPending}
                onClick={() => startTransition(() => deleteStreamAction(slug, schoolId, st.id))}
                className="text-slate-500 hover:text-rose-400 cursor-pointer"
              >
                Delete
              </button>
            </div>
          </div>
        )
      )}
    </div>
  );
}

export function StudentTableEditor({
  slug,
  schoolId,
  students,
  streams,
}: {
  slug: string;
  schoolId: string;
  students: StudentItem[];
  streams: StreamItem[];
}) {
  const [editing, setEditing] = useState<StudentItem | null>(null);
  const [isPending, startTransition] = useTransition();
  const streamMap = new Map(streams.map((s) => [s.id, `${s.gradeLevel} ${s.streamName}`]));

  if (students.length === 0) {
    return <p className="text-sm text-slate-400">No learners admitted yet. Admit your first learner above.</p>;
  }

  return (
    <div className="space-y-4">
      {editing && (
        <form
          action={(fd) => {
            startTransition(async () => {
              await updateStudentAction(slug, schoolId, editing.id, fd);
              setEditing(null);
            });
          }}
          className="bg-slate-950 border border-emerald-500/50 rounded-xl p-4 space-y-3"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-emerald-400 uppercase">
              Editing Learner • {editing.admissionNumber}
            </span>
            <button type="button" onClick={() => setEditing(null)} className="text-xs text-slate-400 hover:text-white cursor-pointer">✕ Close</button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-sm">
            <input name="firstName" defaultValue={editing.firstName} required placeholder="First Name" className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5" />
            <input name="middleName" defaultValue={editing.middleName || ""} placeholder="Middle Name" className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5" />
            <input name="lastName" defaultValue={editing.lastName} required placeholder="Surname" className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5" />
            <select name="streamId" defaultValue={editing.streamId || ""} className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5">
              <option value="">-- Unassigned Stream --</option>
              {streams.map((st) => (
                <option key={st.id} value={st.id}>{st.gradeLevel} {st.streamName}</option>
              ))}
            </select>
            <input name="birthCertEntryNo" defaultValue={editing.birthCertEntryNo || ""} placeholder="Birth Cert Entry No. (10 digits)" className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5" />
            <input name="kemisUli" defaultValue={editing.kemisUli || ""} placeholder="KEMIS ULI / UPI" className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5" />
            <input name="knecAssessmentNo" defaultValue={editing.knecAssessmentNo || ""} placeholder="KNEC Assessment No." className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5" />
            <select name="seniorPathway" defaultValue={editing.seniorPathway} className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5">
              <option value="UNASSIGNED">Unassigned Pathway</option>
              <option value="STEM">STEM</option>
              <option value="SOCIAL_SCIENCES">Social Sciences</option>
              <option value="ARTS_SPORTS">Arts &amp; Sports Science</option>
            </select>
            <select name="boardingType" defaultValue={editing.boardingType === "DAY" ? "DAY" : "BOARDING"} className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5">
              <option value="BOARDING">Boarding</option>
              <option value="DAY">Day Scholar</option>
            </select>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setEditing(null)} className="text-xs px-3 py-1.5 text-slate-400 cursor-pointer">Cancel</button>
            <button type="submit" disabled={isPending} className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs px-4 py-1.5 rounded-lg cursor-pointer">
              {isPending ? "Saving..." : "Save & Re-Validate KEMIS"}
            </button>
          </div>
        </form>
      )}

      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="text-xs uppercase text-slate-400 border-b border-slate-800">
            <tr>
              <th className="py-2.5 px-3">Adm No.</th>
              <th className="py-2.5 px-3">Learner Name</th>
              <th className="py-2.5 px-3">Stream</th>
              <th className="py-2.5 px-3">Birth Entry No.</th>
              <th className="py-2.5 px-3">KEMIS ULI</th>
              <th className="py-2.5 px-3">KEMIS Status</th>
              <th className="py-2.5 px-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60">
            {students.map((st) => (
              <tr key={st.id}>
                <td className="py-2.5 px-3 font-mono text-emerald-400">{st.admissionNumber}</td>
                <td className="py-2.5 px-3 font-medium text-white">{st.firstName} {st.middleName || ""} {st.lastName}</td>
                <td className="py-2.5 px-3 text-xs text-slate-300">{(st.streamId && streamMap.get(st.streamId)) || "—"}</td>
                <td className="py-2.5 px-3 font-mono text-xs">{st.birthCertEntryNo || "—"}</td>
                <td className="py-2.5 px-3 font-mono text-xs">{st.kemisUli || "—"}</td>
                <td className="py-2.5 px-3 text-xs">
                  <span className={`px-2 py-0.5 rounded-full font-medium ${st.kemisStatus === "VALID" ? "bg-emerald-500/15 text-emerald-400" : st.kemisStatus === "PENDING_ULI" ? "bg-amber-500/15 text-amber-400" : "bg-rose-500/15 text-rose-400"}`}>
                    {st.kemisStatus}
                  </span>
                  {st.kemisValidationError && <div className="text-rose-400 mt-1">{st.kemisValidationError}</div>}
                </td>
                <td className="py-2.5 px-3 text-right">
                  <button type="button" onClick={() => setEditing(st)} className="text-xs text-indigo-400 hover:text-indigo-300 font-medium cursor-pointer">
                    Edit
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
