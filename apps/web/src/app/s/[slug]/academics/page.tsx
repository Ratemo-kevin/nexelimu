import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  withSuperAdminContext,
  withTenantContext,
  schools,
  subjects,
  exams,
  examMarks,
  students,
  reportCards,
  eq,
  desc,
} from "@nexelimu/db";
import {
  createSubjectAction,
  createExamAction,
  verifyExamAction,
  publishExamReportsAction,
  unpublishExamAction,
} from "./actions";
import { MarksGrid } from "./MarksGrid";

export const dynamic = "force-dynamic";

export default async function AcademicsPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ examId?: string }>;
}) {
  const { slug } = await params;
  const session = await getSession();
  if (!session || session.schoolSlug !== slug) redirect("/login");
  if (session.role === "STUDENT") redirect(`/s/${slug}/portal`);
  const { examId } = await searchParams;

  const [school] = await withSuperAdminContext((tx) =>
    tx.select().from(schools).where(eq(schools.slug, slug))
  );
  if (!school) notFound();

  const data = await withTenantContext(school.id, async (tx) => {
    const allSubjects = await tx.select().from(subjects).where(eq(subjects.schoolId, school.id)).orderBy(subjects.code);
    const allExams = await tx.select().from(exams).where(eq(exams.schoolId, school.id)).orderBy(desc(exams.createdAt));
    const activeExam = allExams.find((e) => e.id === examId) || allExams[0] || null;
    const allStudents = await tx.select().from(students).where(eq(students.schoolId, school.id)).orderBy(students.admissionNumber);
    const marks = activeExam
      ? await tx.select().from(examMarks).where(eq(examMarks.examId, activeExam.id))
      : [];
    const reports = activeExam
      ? await tx.select().from(reportCards).where(eq(reportCards.examId, activeExam.id))
      : [];
    return { allSubjects, allExams, activeExam, allStudents, marks, reports };
  });

  const studentMap = new Map(data.allStudents.map((s) => [s.id, s]));

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 p-6 md:p-10">
      <div className="max-w-7xl mx-auto space-y-8">
        <header className="flex flex-col md:flex-row md:items-center justify-between border-b border-slate-800 pb-6 gap-4">
          <div>
            <Link href={`/s/${slug}`} className="text-xs text-slate-400 hover:text-white">
              ← Back to {school.name} Registry
            </Link>
            <h1 className="text-3xl font-bold mt-1">Nexelimu Analytics &amp; Report Forms</h1>
            <p className="text-slate-400 text-sm">
              Hybrid CBC &amp; 8-4-4 Grading • Draft → Dean Verify → Principal Publish Workflow
            </p>
          </div>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <section className="bg-slate-900/70 border border-slate-800 rounded-2xl p-6 space-y-3">
            <h2 className="text-lg font-semibold">1. Subjects / CBC Learning Areas</h2>
            <form action={createSubjectAction.bind(null, slug, school.id)} className="grid grid-cols-2 gap-2.5">
              <input name="code" required placeholder="Code (e.g., MAT, ENG, PHY)" className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm" />
              <input name="name" required placeholder="Subject Name (e.g., Mathematics)" className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm" />
              <select name="curriculum" className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm">
                <option value="CBC">CBC</option>
                <option value="8_4_4">8-4-4</option>
              </select>
              <select name="pathwayCategory" className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm">
                <option value="UNASSIGNED">Pathway Weight (Optional)</option>
                <option value="STEM">STEM</option>
                <option value="SOCIAL_SCIENCES">Social Sciences</option>
                <option value="ARTS_SPORTS">Arts &amp; Sports</option>
              </select>
              <button type="submit" className="col-span-2 bg-indigo-500 hover:bg-indigo-400 text-white font-semibold text-sm py-2 rounded-lg cursor-pointer">
                + Add Subject
              </button>
            </form>
            <div className="flex flex-wrap gap-2 pt-2">
              {data.allSubjects.map((sub) => (
                <span key={sub.id} className="text-xs bg-slate-950 border border-slate-800 px-2.5 py-1 rounded-lg">
                  <strong className="text-indigo-400">{sub.code}</strong> {sub.name}
                </span>
              ))}
            </div>
          </section>

          <section className="bg-slate-900/70 border border-slate-800 rounded-2xl p-6 space-y-3">
            <h2 className="text-lg font-semibold">2. Create Exam &amp; Approval Pipeline</h2>
            <form action={createExamAction.bind(null, slug, school.id)} className="grid grid-cols-3 gap-2.5">
              <input name="name" required placeholder="Exam (e.g., Term 1 End-Term)" className="col-span-2 bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm" />
              <select name="term" className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm">
                <option value="Term 1">Term 1</option>
                <option value="Term 2">Term 2</option>
                <option value="Term 3">Term 3</option>
              </select>
              <select name="curriculum" className="col-span-2 bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm">
                <option value="CBC">CBC Grading (EE / ME / AE / BE + Pathway)</option>
                <option value="8_4_4">8-4-4 Grading (A to E + 12-Pt Scale)</option>
              </select>
              <button type="submit" className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm py-2 rounded-lg cursor-pointer">
                + Create Exam
              </button>
            </form>

            {data.activeExam && (
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="font-bold text-white">{data.activeExam.name} ({data.activeExam.term})</div>
                  <div className="text-xs text-slate-400">Status: <strong className="text-amber-400">{data.activeExam.status}</strong></div>
                </div>
                <div className="flex gap-2">
                  {data.activeExam.status === "DRAFT" && (
                    <form action={verifyExamAction.bind(null, slug, school.id, data.activeExam.id)}>
                      <button type="submit" className="text-xs bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold px-3.5 py-2 rounded-lg cursor-pointer">
                        Dean: Verify Marks →
                      </button>
                    </form>
                  )}
                  {data.activeExam.status === "PRINCIPAL_PUBLISHED" && (
                    <form action={unpublishExamAction.bind(null, slug, school.id, data.activeExam.id)}>
                      <button type="submit" className="text-xs bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/40 text-rose-300 font-semibold px-3.5 py-2 rounded-lg cursor-pointer">
                        Principal: Unpublish to Edit
                      </button>
                    </form>
                  )}
                  {data.activeExam.status !== "PRINCIPAL_PUBLISHED" && (
                    <form action={publishExamReportsAction.bind(null, slug, school.id, data.activeExam.id)}>
                      <button type="submit" className="text-xs bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold px-3.5 py-2 rounded-lg cursor-pointer">
                        Principal: Publish Report Cards
                      </button>
                    </form>
                  )}
                </div>
              </div>
            )}
          </section>
        </div>

        {data.activeExam && (
          <section className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4">
            <h2 className="text-lg font-semibold">3. Subject Teacher Marks Entry ({data.activeExam.name})</h2>
            <MarksGrid
              slug={slug}
              schoolId={school.id}
              examId={data.activeExam.id}
              curriculum={data.activeExam.curriculum}
              isLocked={data.activeExam.status === "PRINCIPAL_PUBLISHED"}
              students={data.allStudents}
              subjects={data.allSubjects}
              existingMarks={data.marks}
            />
          </section>
        )}

        {data.reports.length > 0 && (
          <section className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4">
            <h2 className="text-lg font-semibold">4. Published Official Report Forms (With QR Verification)</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {data.reports.map((rep) => {
                const st = studentMap.get(rep.studentId);
                return (
                  <div key={rep.id} className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-2">
                    <div className="flex justify-between items-start">
                      <div>
                        <div className="font-bold text-white">{st ? `${st.firstName} ${st.lastName}` : "Learner"}</div>
                        <div className="text-xs text-slate-400 font-mono">{st?.admissionNumber} • Rank #{rep.streamPosition}/{rep.streamTotal}</div>
                      </div>
                      <span className="text-xs font-bold bg-emerald-500/15 text-emerald-400 px-2.5 py-1 rounded-lg">
                        {rep.meanGradeOrRubric}
                      </span>
                    </div>
                    <div className="text-xs text-slate-300">
                      Mean: <strong>{rep.meanScore}%</strong> • Pathway: <strong>{rep.recommendedPathway}</strong>
                    </div>
                    <div className="pt-2 border-t border-slate-800 flex items-center justify-between text-xs">
                      <span className="font-mono text-slate-500">{rep.verificationCode}</span>
                      <Link href={`/verify/${rep.verificationCode}`} target="_blank" className="text-emerald-400 hover:underline font-semibold">
                        Open Official Report Form →
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
