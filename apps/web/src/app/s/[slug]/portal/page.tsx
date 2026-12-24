import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { withSuperAdminContext, withTenantContext, schools, students, appUsers, reportCards, exams, attendanceRecords, schoolCirculars, eq, desc } from "@nexelimu/db";
import { getSession } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function StudentParentPortalPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const session = await getSession();
  if (!session || session.schoolSlug !== slug) redirect("/login");

  const [school] = await withSuperAdminContext((tx) => tx.select().from(schools).where(eq(schools.slug, slug)));
  if (!school) notFound();

  const [userRecord] = await withSuperAdminContext((tx) => tx.select().from(appUsers).where(eq(appUsers.id, session.userId)));

  const data = await withTenantContext(school.id, async (tx) => {
    const circulars = await tx.select().from(schoolCirculars).where(eq(schoolCirculars.schoolId, school.id)).orderBy(desc(schoolCirculars.createdAt)).limit(15);
    if (!userRecord?.studentId) return { student: null, reports: [], examMap: new Map(), attendance: [], circulars };
    const [student] = await tx.select().from(students).where(eq(students.id, userRecord.studentId));
    const reports = await tx.select().from(reportCards).where(eq(reportCards.studentId, userRecord.studentId)).orderBy(desc(reportCards.publishedAt));
    const allExams = await tx.select().from(exams).where(eq(exams.schoolId, school.id));
    const attendance = await tx.select().from(attendanceRecords).where(eq(attendanceRecords.studentId, userRecord.studentId)).orderBy(desc(attendanceRecords.updatedAt)).limit(10);
    return { student, reports, examMap: new Map(allExams.map((e) => [e.id, e])), attendance, circulars };
  });

  return (
    <main className="p-6 md:p-10 max-w-6xl mx-auto space-y-6">
      <header className="border-b border-slate-800 pb-5">
        <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">Learner &amp; Guardian Portal</span>
        <h1 className="text-2xl font-bold mt-1">{data.student ? `${data.student.firstName} ${data.student.lastName}` : session.fullName}</h1>
        <p className="text-xs text-slate-400 mt-1">
          {school.name} • Admission No: <strong className="font-mono text-emerald-400">{data.student?.admissionNumber || "Awaiting Link"}</strong> • KEMIS ULI: <strong className="font-mono">{data.student?.kemisUli || "Pending"}</strong>
        </p>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-3">
          <h2 className="text-base font-bold text-white">Official Term Report Forms</h2>
          {data.reports.length === 0 ? (
            <p className="text-xs text-slate-400">No published report forms yet.</p>
          ) : data.reports.map((rep) => {
            const ex = data.examMap.get(rep.examId);
            return (
              <div key={rep.id} className="flex items-center justify-between bg-slate-950 border border-slate-800 rounded-xl p-3.5 text-xs">
                <div>
                  <strong className="text-white block">{ex?.name || "Term Exam"}</strong>
                  <span className="text-slate-400">Mean: <strong className="text-emerald-400">{rep.meanScore}%</strong> ({rep.meanGradeOrRubric}) • Rank #{rep.streamPosition}/{rep.streamTotal}</span>
                </div>
                <Link href={`/verify/${rep.verificationCode}`} target="_blank" className="bg-emerald-500 text-slate-950 font-bold px-3 py-2 rounded-lg">Download / Print →</Link>
              </div>
            );
          })}
        </section>

        <section className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-3">
          <h2 className="text-base font-bold text-white">Newsletters, Circulars &amp; Assignments</h2>
          {data.circulars.length === 0 ? (
            <p className="text-xs text-slate-400">No circulars or assignments posted yet.</p>
          ) : data.circulars.map((c) => (
            <div key={c.id} className="flex items-center justify-between bg-slate-950 border border-slate-800 rounded-xl p-3 text-xs">
              <div>
                <span className="text-[10px] font-bold uppercase text-indigo-400 mr-2">[{c.category}]</span>
                <strong className="text-white">{c.title}</strong>
              </div>
              <a href={c.fileUrl} download={c.fileName} target="_blank" rel="noreferrer" className="bg-indigo-500/20 text-indigo-300 border border-indigo-500/40 px-3 py-1 rounded-lg font-semibold">↓ Download</a>
            </div>
          ))}
        </section>
      </div>
    </main>
  );
}
