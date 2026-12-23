"use client";

import { useState, useMemo } from "react";
import * as XLSX from "xlsx";

type StreamOption = { id: string; gradeLevel: string; streamName: string };
type StudentRecord = {
  id: string;
  admissionNumber: string;
  firstName: string;
  middleName: string | null;
  lastName: string;
  gender: string;
  streamId: string | null;
  boardingType: string;
  kemisUli: string | null;
  birthCertEntryNo: string | null;
  knecAssessmentNo: string | null;
  seniorPathway: string;
  kemisStatus: string;
};

const ALL_COLUMNS = [
  { key: "adm", label: "Adm No." },
  { key: "name", label: "Learner Full Name" },
  { key: "gender", label: "Gender" },
  { key: "stream", label: "Stream" },
  { key: "kemis", label: "KEMIS ULI" },
  { key: "birth", label: "Birth Entry No." },
  { key: "knec", label: "KNEC No." },
  { key: "pathway", label: "Pathway" },
  { key: "boarding", label: "Boarding" },
] as const;

export function ClassListBuilder({
  schoolName,
  county,
  knecCode,
  streams,
  students,
}: {
  schoolName: string;
  county: string;
  knecCode: string | null;
  streams: StreamOption[];
  students: StudentRecord[];
}) {
  const [title, setTitle] = useState("OFFICIAL CLASS LIST & MARKSHEET");
  const [streamFilter, setStreamFilter] = useState("ALL");
  const [genderFilter, setGenderFilter] = useState("ALL");
  const [kemisFilter, setKemisFilter] = useState("ALL");
  const [selectedCols, setSelectedCols] = useState<string[]>(["adm", "name", "gender", "stream", "kemis"]);
  const [blankCols, setBlankCols] = useState<string[]>(["CAT 1 (/30)", "CAT 2 (/30)", "END TERM", "SIGN"]);
  const [newBlankLabel, setNewBlankLabel] = useState("");

  const streamMap = useMemo(() => new Map(streams.map((s) => [s.id, `${s.gradeLevel} ${s.streamName}`])), [streams]);

  const filtered = useMemo(() => {
    return students.filter((s) => {
      if (streamFilter !== "ALL" && s.streamId !== streamFilter) return false;
      if (genderFilter !== "ALL" && s.gender !== genderFilter) return false;
      if (kemisFilter === "VALID" && s.kemisStatus !== "VALID") return false;
      if (kemisFilter === "ISSUES" && s.kemisStatus === "VALID") return false;
      return true;
    });
  }, [students, streamFilter, genderFilter, kemisFilter]);

  function toggleCol(key: string) {
    setSelectedCols((prev) => (prev.includes(key) ? prev.filter((c) => c !== key) : [...prev, key]));
  }

  function addBlankCol() {
    if (!newBlankLabel.trim() || blankCols.length >= 10) return;
    setBlankCols((prev) => [...prev, newBlankLabel.trim().toUpperCase()]);
    setNewBlankLabel("");
  }

  function buildExportRows() {
    return filtered.map((s, idx) => {
      const row: Record<string, string | number> = { "#": idx + 1 };
      if (selectedCols.includes("adm")) row["Adm No."] = s.admissionNumber;
      if (selectedCols.includes("name")) row["Learner Name"] = `${s.firstName} ${s.middleName || ""} ${s.lastName}`.replace(/\s+/g, " ").trim();
      if (selectedCols.includes("gender")) row["Gender"] = s.gender;
      if (selectedCols.includes("stream")) row["Stream"] = (s.streamId && streamMap.get(s.streamId)) || "";
      if (selectedCols.includes("kemis")) row["KEMIS ULI"] = s.kemisUli || "";
      if (selectedCols.includes("birth")) row["Birth Entry No."] = s.birthCertEntryNo || "";
      if (selectedCols.includes("knec")) row["KNEC No."] = s.knecAssessmentNo || "";
      if (selectedCols.includes("pathway")) row["Pathway"] = s.seniorPathway;
      if (selectedCols.includes("boarding")) row["Boarding"] = s.boardingType;
      blankCols.forEach((b) => { row[b] = ""; });
      return row;
    });
  }

  function downloadExcel() {
    const ws = XLSX.utils.json_to_sheet(buildExportRows());
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "ClassList");
    XLSX.writeFile(wb, `${schoolName.replace(/\s+/g, "_")}_ClassList.xlsx`);
  }

  function downloadKemisCsv() {
    const kemisRows = filtered.map((s) => ({
      ADMISSION_NO: s.admissionNumber,
      SURNAME: s.lastName,
      FIRST_NAME: s.firstName,
      MIDDLE_NAME: s.middleName || "",
      GENDER: s.gender,
      BIRTH_CERT_ENTRY_NO: s.birthCertEntryNo || "",
      KEMIS_ULI: s.kemisUli || "",
      KNEC_ASSESSMENT_NO: s.knecAssessmentNo || "",
      KEMIS_VALIDATION_STATUS: s.kemisStatus,
    }));
    const ws = XLSX.utils.json_to_sheet(kemisRows);
    const csv = XLSX.utils.sheet_to_csv(ws);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${schoolName.replace(/\s+/g, "_")}_KEMIS_Export.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Left Controls Panel (Hidden on Print) */}
      <aside className="lg:col-span-4 bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-5 print:hidden h-fit">
        <div>
          <label className="text-xs text-slate-400 block mb-1">Document Header Title</label>
          <input value={title} onChange={(e) => setTitle(e.target.value)} className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm" />
        </div>

        <div className="space-y-2">
          <span className="text-xs font-semibold uppercase text-slate-400">Sub-List Filters</span>
          <select value={streamFilter} onChange={(e) => setStreamFilter(e.target.value)} className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm">
            <option value="ALL">All Streams ({students.length})</option>
            {streams.map((st) => (
              <option key={st.id} value={st.id}>{st.gradeLevel} {st.streamName}</option>
            ))}
          </select>
          <div className="grid grid-cols-2 gap-2">
            <select value={genderFilter} onChange={(e) => setGenderFilter(e.target.value)} className="bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-2 text-xs">
              <option value="ALL">All Genders</option>
              <option value="MALE">Boys Only</option>
              <option value="FEMALE">Girls Only</option>
            </select>
            <select value={kemisFilter} onChange={(e) => setKemisFilter(e.target.value)} className="bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-2 text-xs">
              <option value="ALL">All KEMIS Status</option>
              <option value="VALID">Valid KEMIS Only</option>
              <option value="ISSUES">Invalid / Pending</option>
            </select>
          </div>
        </div>

        <div className="space-y-2">
          <span className="text-xs font-semibold uppercase text-slate-400">Visible Data Columns</span>
          <div className="flex flex-wrap gap-1.5">
            {ALL_COLUMNS.map((col) => {
              const active = selectedCols.includes(col.key);
              return (
                <button
                  key={col.key}
                  type="button"
                  onClick={() => toggleCol(col.key)}
                  className={`text-xs px-2.5 py-1 rounded-lg border cursor-pointer ${active ? "bg-indigo-500/20 border-indigo-500/50 text-indigo-300" : "bg-slate-950 border-slate-800 text-slate-500"}`}
                >
                  {active ? "✓ " : "+ "}{col.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-2">
          <span className="text-xs font-semibold uppercase text-slate-400">Custom Blank Columns ({blankCols.length}/10)</span>
          <div className="flex gap-1.5">
            <input
              value={newBlankLabel}
              onChange={(e) => setNewBlankLabel(e.target.value)}
              placeholder="e.g., CAT 3, LAB FEE"
              className="flex-1 bg-slate-950 border border-slate-800 rounded-lg px-3 py-1.5 text-xs"
            />
            <button type="button" onClick={addBlankCol} className="bg-indigo-500 text-white text-xs font-semibold px-3 py-1.5 rounded-lg cursor-pointer">
              Add
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {blankCols.map((b, i) => (
              <span key={i} className="text-[11px] bg-slate-950 border border-slate-800 px-2 py-0.5 rounded flex items-center gap-1.5">
                {b}
                <button type="button" onClick={() => setBlankCols((p) => p.filter((_, idx) => idx !== i))} className="text-rose-400 cursor-pointer">×</button>
              </span>
            ))}
          </div>
        </div>

        <div className="pt-2 border-t border-slate-800 space-y-2">
          <button type="button" onClick={() => window.print()} className="w-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs py-2.5 rounded-lg cursor-pointer">
            Print / Save A4 PDF
          </button>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={downloadExcel} className="bg-slate-800 hover:bg-slate-700 text-white font-semibold text-xs py-2 rounded-lg cursor-pointer">
              Download Excel (.xlsx)
            </button>
            <button type="button" onClick={downloadKemisCsv} className="bg-slate-800 hover:bg-slate-700 text-amber-300 font-semibold text-xs py-2 rounded-lg cursor-pointer">
              KEMIS Bulk CSV
            </button>
          </div>
        </div>
      </aside>

      {/* Right Live A4 Preview Sheet */}
      <section className="lg:col-span-8 bg-white text-slate-900 rounded-2xl p-6 md:p-8 shadow-xl print:shadow-none print:rounded-none print:p-0">
        <div className="border-b-2 border-slate-900 pb-3 mb-4 flex justify-between items-end">
          <div>
            <h2 className="text-xl font-extrabold uppercase tracking-tight">{schoolName}</h2>
            <p className="text-xs text-slate-600">{county} County • KNEC Code: {knecCode || "N/A"}</p>
            <p className="text-sm font-bold mt-1 text-slate-900">{title}</p>
          </div>
          <div className="text-right text-xs text-slate-600">
            <div>Total Listed: <strong>{filtered.length}</strong></div>
            <div>Date: {new Date().toLocaleDateString("en-KE")}</div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse border border-slate-400">
            <thead className="bg-slate-100 uppercase">
              <tr>
                <th className="p-2 border border-slate-400 w-8">#</th>
                {selectedCols.includes("adm") && <th className="p-2 border border-slate-400">Adm No.</th>}
                {selectedCols.includes("name") && <th className="p-2 border border-slate-400">Learner Full Name</th>}
                {selectedCols.includes("gender") && <th className="p-2 border border-slate-400">Sex</th>}
                {selectedCols.includes("stream") && <th className="p-2 border border-slate-400">Stream</th>}
                {selectedCols.includes("kemis") && <th className="p-2 border border-slate-400">KEMIS ULI</th>}
                {selectedCols.includes("birth") && <th className="p-2 border border-slate-400">Birth Entry</th>}
                {selectedCols.includes("knec") && <th className="p-2 border border-slate-400">KNEC No.</th>}
                {selectedCols.includes("pathway") && <th className="p-2 border border-slate-400">Pathway</th>}
                {selectedCols.includes("boarding") && <th className="p-2 border border-slate-400">Type</th>}
                {blankCols.map((b, i) => (
                  <th key={i} className="p-2 border border-slate-400 min-w-[72px] text-center">{b}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.map((s, idx) => (
                <tr key={s.id}>
                  <td className="p-2 border border-slate-400">{idx + 1}</td>
                  {selectedCols.includes("adm") && <td className="p-2 border border-slate-400 font-mono">{s.admissionNumber}</td>}
                  {selectedCols.includes("name") && <td className="p-2 border border-slate-400 font-medium">{s.firstName} {s.middleName || ""} {s.lastName}</td>}
                  {selectedCols.includes("gender") && <td className="p-2 border border-slate-400">{s.gender[0]}</td>}
                  {selectedCols.includes("stream") && <td className="p-2 border border-slate-400">{(s.streamId && streamMap.get(s.streamId)) || "—"}</td>}
                  {selectedCols.includes("kemis") && <td className="p-2 border border-slate-400 font-mono">{s.kemisUli || "—"}</td>}
                  {selectedCols.includes("birth") && <td className="p-2 border border-slate-400 font-mono">{s.birthCertEntryNo || "—"}</td>}
                  {selectedCols.includes("knec") && <td className="p-2 border border-slate-400 font-mono">{s.knecAssessmentNo || "—"}</td>}
                  {selectedCols.includes("pathway") && <td className="p-2 border border-slate-400">{s.seniorPathway}</td>}
                  {selectedCols.includes("boarding") && <td className="p-2 border border-slate-400">{s.boardingType}</td>}
                  {blankCols.map((_, i) => (
                    <td key={i} className="p-2 border border-slate-400"></td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
