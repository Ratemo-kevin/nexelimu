import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  withSuperAdminContext,
  withTenantContext,
  schools,
  students,
  exams,
  subjects,
  reportCards,
  eq,
  desc,
} from "@nexelimu/db";
import { generateAiRemarksForExamAction, scanMarksheetOcrAction } from "./actions";

export const dynamic = "force-dynamic";

export default async function AiSuitePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const session = await getSession();
  if (!session || session.schoolSlug !== slug) redirect("/login");
  if (session.role === "STUDENT") redirect(`/s/${slug}/portal`);
  const [school] = await withSuperAdminContext((tx) => tx.select().from(schools).where(eq(schools.slug, slug)));
  if (!school) notFound();

  const data = await withTenantContext(school.id, async (tx) => {
    const allStudents = await tx.select().from(students).orderBy(students.admissionNumber);
    const allExams = await tx.select().from(exams).orderBy(desc(exams.createdAt));
    const allSubjects = await tx.select().from(subjects).orderBy(subjects.code);
    const allReports = await tx.select().from(reportCards).orderBy(desc(reportCards.publishedAt)).limit(10);
    return { allStudents, allExams, allSubjects, allReports };
  });

  const stMap = new Map(data.allStudents.map((s) => [s.id, s]));
  const kemisIssues = data.allStudents.filter((s) => s.kemisStatus !== "VALID" || !s.knecAssessmentNo);

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 p-6 md:p-10">
      <div className="max-w-7xl mx-auto space-y-8">
        <header className="border-b border-slate-800 pb-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <Link href={`/s/${slug}`} className="text-xs text-slate-400 hover:text-white">
              ← Back to {school.name} Registry
            </Link>
            <h1 className="text-3xl font-bold mt-1">Nexelimu AI &amp; OCR Intelligence Suite</h1>
            <p className="text-slate-400 text-sm">
              AI Principal Remarks • Handwritten Marksheet OCR • KEMIS Compliance Audit
            </p>
          </div>
          <span className={`text-xs px-3 py-1.5 rounded-full border font-semibold ${school.modules.aiOcr ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-300" : "bg-amber-500/15 border-amber-500/40 text-amber-300"}`}>
            {school.modules.aiOcr ? "✓ AI/OCR Module Active" : "⚠ Enable AI/OCR in Super Admin"}
          </span>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* 1. AI Report Card Remarks Generator */}
          <section className="bg-slate-900/70 border border-slate-800 rounded-2xl p-6 space-y-4">
            <h2 className="text-lg font-semibold">1. AI Principal Report Card Remarks</h2>
            <p className="text-xs text-slate-400">
              Automatically analyzes each learner&apos;s strongest &amp; weakest subjects and writes personalized CBC/8-4-4 Principal remarks onto their published Report Forms.
            </p>
            <div className="space-y-2.5">
              {data.allExams.map((ex) => (
                <div key={ex.id} className="flex items-center justify-between bg-slate-950 border border-slate-800 rounded-xl p-3 text-xs">
                  <div>
                    <strong className="text-white">{ex.name}</strong> ({ex.term} • {ex.curriculum})
                  </div>
                  <form action={generateAiRemarksForExamAction.bind(null, slug, school.id, ex.id)}>
                    <button type="submit" className="bg-indigo-500 hover:bg-indigo-400 text-white font-semibold px-3.5 py-1.5 rounded-lg cursor-pointer">
                      ✨ Generate AI Remarks
                    </button>
                  </form>
                </div>
              ))}
            </div>

            {data.allReports.length > 0 && (
              <div className="space-y-2 pt-3 border-t border-slate-800 text-xs">
                <div className="text-slate-400 font-semibold">Latest AI-Generated Remarks:</div>
                {data.allReports.map((rep) => {
                  const st = stMap.get(rep.studentId);
                  return (
                    <div key={rep.id} className="bg-slate-950 border border-slate-800 rounded-lg p-3">
                      <div className="font-semibold text-emerald-400">{st?.admissionNumber} {st?.firstName} {st?.lastName} ({rep.meanScore}%)</div>
                      <p className="text-slate-300 mt-1 italic">&ldquo;{rep.principalRemark}&rdquo;</p>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* 2. Handwritten Marksheet OCR Scanner */}
          <section className="bg-slate-900/70 border border-slate-800 rounded-2xl p-6 space-y-4">
            <h2 className="text-lg font-semibold">2. Handwritten Marksheet OCR Scanner</h2>
            <p className="text-xs text-slate-400">
              Snap a photo of a handwritten CAT or exam marksheet. Vision AI extracts Admission Numbers and scores directly into your exam marks table.
            </p>
            <form action={scanMarksheetOcrAction.bind(null, slug, school.id)} className="space-y-3 text-xs">
              <select name="examId" required className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2">
                <option value="">-- Select Target Exam --</option>
                {data.allExams.map((ex) => (
                  <option key={ex.id} value={ex.id}>{ex.name} ({ex.term})</option>
                ))}
              </select>
              <select name="subjectId" required className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2">
                <option value="">-- Select Subject --</option>
                {data.allSubjects.map((sub) => (
                  <option key={sub.id} value={sub.id}>{sub.code} — {sub.name}</option>
                ))}
              </select>
              <input name="sheetImage" type="file" required accept="image/*" className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-slate-300" />
              <button type="submit" className="w-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold py-2.5 rounded-lg cursor-pointer">
                📷 Scan Marksheet &amp; Auto-Import Scores
              </button>
            </form>
          </section>
        </div>

        {/* 3. AI KEMIS & KNEC Compliance Audit */}
        <section className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-3">
          <h2 className="text-lg font-semibold">3. Automated KEMIS &amp; KNEC Compliance Audit ({kemisIssues.length} Flagged)</h2>
          <div className="space-y-2 text-xs">
            {kemisIssues.length === 0 ? (
              <p className="text-emerald-400">✓ All active learners pass KEMIS ULI, Birth Entry No., and KNEC Assessment checks.</p>
            ) : (
              kemisIssues.map((st) => (
                <div key={st.id} className="flex flex-wrap justify-between bg-slate-950 border border-amber-500/30 rounded-xl p-3">
                  <span>
                    <strong className="font-mono text-amber-400">{st.admissionNumber}</strong> — {st.firstName} {st.lastName}
                  </span>
                  <span className="text-rose-300">
                    {st.kemisValidationError || (!st.knecAssessmentNo ? "Missing KNEC Assessment No. (KPSEA/KJSEA)" : "Review KEMIS record")}
                  </span>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
