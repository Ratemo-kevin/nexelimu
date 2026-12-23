"use client";

import { useState, useTransition } from "react";
import { saveMarkAction } from "./actions";

type StudentRow = { id: string; admissionNumber: string; firstName: string; lastName: string };
type SubjectRow = { id: string; code: string; name: string };
type MarkRow = { studentId: string; subjectId: string; score: number; cbcRubric: string; kcseGrade: string };

export function MarksGrid({
  slug,
  schoolId,
  examId,
  curriculum,
  isLocked,
  students,
  subjects,
  existingMarks,
}: {
  slug: string;
  schoolId: string;
  examId: string;
  curriculum: "CBC" | "8_4_4";
  isLocked: boolean;
  students: StudentRow[];
  subjects: SubjectRow[];
  existingMarks: MarkRow[];
}) {
  const [selectedSubject, setSelectedSubject] = useState(subjects[0]?.id || "");
  const [scores, setScores] = useState<Record<string, string>>(() => {
    const map: Record<string, string> = {};
    existingMarks.forEach((m) => {
      map[`${m.studentId}:${m.subjectId}`] = String(m.score);
    });
    return map;
  });
  const [savedKey, setSavedKey] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  if (subjects.length === 0 || students.length === 0) {
    return <p className="text-xs text-slate-400">Add at least one subject and one learner to enter marks.</p>;
  }

  function handleSave(studentId: string) {
    const key = `${studentId}:${selectedSubject}`;
    const num = Number(scores[key]);
    if (Number.isNaN(num) || num < 0 || num > 100) return;

    startTransition(async () => {
      await saveMarkAction(slug, schoolId, examId, studentId, selectedSubject, num);
      setSavedKey(key);
      setTimeout(() => setSavedKey(null), 1500);
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <label className="text-xs text-slate-400">Subject:</label>
          <select
            value={selectedSubject}
            onChange={(e) => setSelectedSubject(e.target.value)}
            className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-1.5 text-sm"
          >
            {subjects.map((sub) => (
              <option key={sub.id} value={sub.id}>{sub.code} — {sub.name}</option>
            ))}
          </select>
        </div>
        {isLocked && (
          <span className="text-xs bg-emerald-500/15 text-emerald-400 px-3 py-1 rounded-full">
            Locked (Published by Principal)
          </span>
        )}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="text-xs uppercase text-slate-400 border-b border-slate-800">
            <tr>
              <th className="py-2 px-3">Adm No.</th>
              <th className="py-2 px-3">Learner</th>
              <th className="py-2 px-3">Score (0–100)</th>
              <th className="py-2 px-3">{curriculum === "CBC" ? "CBC Rubric" : "KCSE Grade"}</th>
              <th className="py-2 px-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60">
            {students.map((st) => {
              const key = `${st.id}:${selectedSubject}`;
              const existing = existingMarks.find((m) => m.studentId === st.id && m.subjectId === selectedSubject);
              return (
                <tr key={st.id}>
                  <td className="py-2 px-3 font-mono text-emerald-400 text-xs">{st.admissionNumber}</td>
                  <td className="py-2 px-3 font-medium text-white">{st.firstName} {st.lastName}</td>
                  <td className="py-2 px-3">
                    <input
                      type="number"
                      min={0}
                      max={100}
                      disabled={isLocked}
                      value={scores[key] ?? ""}
                      onChange={(e) => setScores((p) => ({ ...p, [key]: e.target.value }))}
                      placeholder="0–100"
                      className="w-24 bg-slate-950 border border-slate-800 rounded px-2.5 py-1 text-sm"
                    />
                  </td>
                  <td className="py-2 px-3 font-semibold text-indigo-300 text-xs">
                    {existing ? (curriculum === "CBC" ? existing.cbcRubric : existing.kcseGrade) : "—"}
                  </td>
                  <td className="py-2 px-3 text-right">
                    {!isLocked && (
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => handleSave(st.id)}
                        className="text-xs bg-indigo-500 hover:bg-indigo-400 text-white px-3 py-1 rounded cursor-pointer"
                      >
                        {savedKey === key ? "✓ Saved" : "Save"}
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
