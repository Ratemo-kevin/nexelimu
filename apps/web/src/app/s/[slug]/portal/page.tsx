import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import {
  withSuperAdminContext,
  withTenantContext,
  schools,
  students,
  appUsers,
  reportCards,
  exams,
  examMarks,
  subjects,
  attendanceRecords,
  exeatPasses,
  schoolCirculars,
  eq,
  desc,
} from "@nexelimu/db";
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
    const rawCirculars = await tx
      .select()
      .from(schoolCirculars)
      .where(eq(schoolCirculars.schoolId, school.id))
      .orderBy(desc(schoolCirculars.createdAt))
      .limit(20);

    const circulars = rawCirculars.filter(
      (c) => !c.targetAudience || c.targetAudience === "ALL" || c.targetAudience.includes("PARENTS") || c.targetAudience.includes("LEARNERS")
    );

    if (!userRecord?.studentId) {
      return { student: null, reports: [], examMap: new Map(), marks: [], subjectMap: new Map(), attendance: [], exeats: [], circulars };
    }

    const [student] = await tx.select().from(students).where(eq(students.id, userRecord.studentId));
    const reports = await tx.select().from(reportCards).where(eq(reportCards.studentId, userRecord.studentId)).orderBy(desc(reportCards.publishedAt));
    const marks = await tx.select().from(examMarks).where(eq(examMarks.studentId, userRecord.studentId)).orderBy(desc(examMarks.updatedAt));
    const allExams = await tx.select().from(exams).where(eq(exams.schoolId, school.id));
    const allSubjects = await tx.select().from(subjects).where(eq(subjects.schoolId, school.id));
    const attendance = await tx.select().from(attendanceRecords).where(eq(attendanceRecords.studentId, userRecord.studentId)).orderBy(desc(attendanceRecords.updatedAt)).limit(30);
    const exeats = await tx.select().from(exeatPasses).where(eq(exeatPasses.studentId, userRecord.studentId)).orderBy(desc(exeatPasses.createdAt)).limit(5);

    return {
      student,
      reports,
      examMap: new Map(allExams.map((e) => [e.id, e])),
      marks,
      subjectMap: new Map(allSubjects.map((s) => [s.id, s])),
      attendance,
      exeats,
      circulars,
    };
  });

  const presentDays = data.attendance.filter((a) => a.status === "PRESENT").length;
  const absentDays = data.attendance.filter((a) => a.status === "ABSENT").length;

  return (
    <main className="p-6 md:p-10 max-w-6xl mx-auto space-y-6">
      {/* Digital Learner Passport Header */}
      <header className="bg-slate-900 border border-slate-800 rounded-2xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">Digital Learner &amp; Guardian Passport</span>
          <h1 className="text-2xl font-extrabold">{data.student ? `${data.student.firstName} ${data.student.lastName}` : session.fullName}</h1>
          <p className="text-xs text-slate-400">
            {school.name} • Adm No: <strong className="font-mono text-emerald-400">{data.student?.admissionNumber || "Awaiting Link"}</strong> • KEMIS ULI: <strong className="font-mono">{data.student?.kemisUli || "Pending"}</strong>
            {data.student?.knecAssessmentNo ? ` • KNEC: ${data.student.knecAssessmentNo}` : ""}
          </p>
        </div>
        <div className="flex flex-wrap gap-2 text-xs">
          <div className="bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2">
            <span className="text-[10px] uppercase text-slate-400 block">Attendance (Last 30)</span>
            <strong className="text-emerald-400">{presentDays} Present</strong> • <span className="text-rose-400">{absentDays} Absent</span>
          </div>
          <div className="bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2">
            <span className="text-[10px] uppercase text-slate-400 block">Curriculum Track</span>
            <strong className="text-indigo-400">{school.category}</strong>
          </div>
        </div>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Official Report Forms */}
        <section className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-3">
          <h2 className="text-base font-bold">Official Term Report Forms &amp; Ranking</h2>
          {data.reports.length === 0 ? (
            <p className="text-xs text-slate-400">No published report forms yet. Your report form appears here as soon as your school dean publishes exam results.</p>
          ) : data.reports.map((rep) => {
            const ex = data.examMap.get(rep.examId);
            return (
              <div key={rep.id} className="flex items-center justify-between bg-slate-950 border border-slate-800 rounded-xl p-3.5 text-xs">
                <div>
                  <strong className="block">{ex?.name || "Term Exam"}</strong>
                  <span className="text-slate-400">Mean: <strong className="text-emerald-400">{rep.meanScore}%</strong> ({rep.meanGradeOrRubric}) • Rank #{rep.streamPosition}/{rep.streamTotal}</span>
                </div>
                <Link href={`/verify/${rep.verificationCode}`} target="_blank" className="bg-emerald-500 text-slate-950 font-bold px-3 py-2 rounded-lg shrink-0">Download PDF / QR →</Link>
              </div>
            );
          })}
        </section>

        {/* Subject Performance Breakdown */}
        <section className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-3">
          <h2 className="text-base font-bold">Subject Scores &amp; Teacher Remarks</h2>
          {data.marks.length === 0 ? (
            <p className="text-xs text-slate-400">No subject scores recorded yet.</p>
          ) : (
            <div className="space-y-2 text-xs max-h-64 overflow-y-auto">
              {data.marks.map((m) => {
                const sub = data.subjectMap.get(m.subjectId);
                return (
                  <div key={m.id} className="bg-slate-950 border border-slate-800 rounded-xl p-3 flex items-center justify-between gap-3">
                    <div>
                      <strong className="block">{sub?.name || "Subject"}</strong>
                      {m.remark && <span className="text-slate-400 italic">&ldquo;{m.remark}&rdquo;</span>}
                    </div>
                    <span className="font-mono font-bold text-emerald-400 bg-emerald-500/10 px-2.5 py-1 rounded-lg shrink-0">
                      {m.score}% ({m.cbcRubric || m.kcseGrade || "—"})
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Assignments, Exam Timetables & Newsletters */}
        <section className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-3">
          <h2 className="text-base font-bold">Assignments, Exam Timetables &amp; Newsletters</h2>
          {data.circulars.length === 0 ? (
            <p className="text-xs text-slate-400">No assignments or newsletters posted for learners/parents yet.</p>
          ) : data.circulars.map((c) => (
            <div key={c.id} className="flex items-center justify-between bg-slate-950 border border-slate-800 rounded-xl p-3 text-xs">
              <div>
                <span className="text-[10px] font-bold uppercase text-indigo-400 mr-2">[{c.category}]</span>
                <strong>{c.title}</strong>
              </div>
              <a href={c.fileUrl} download={c.fileName} target="_blank" rel="noreferrer" className="bg-indigo-500/20 text-indigo-300 border border-indigo-500/40 px-3 py-1 rounded-lg font-semibold shrink-0">↓ Download</a>
            </div>
          ))}
        </section>

        {/* Gate Exeat & Campus Safety Log */}
        <section className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-3">
          <h2 className="text-base font-bold">Campus Safety &amp; Gate Exeat Passes</h2>
          {data.exeats.length === 0 ? (
            <p className="text-xs text-slate-400">No gate exeat passes issued for this learner.</p>
          ) : data.exeats.map((ex) => (
            <div key={ex.id} className="bg-slate-950 border border-slate-800 rounded-xl p-3 text-xs flex items-center justify-between">
              <div>
                <strong className="block">{ex.reason}</strong>
                <span className="text-slate-400">Picked by: {ex.pickedBy} • Pass: {ex.passCode}</span>
              </div>
              <span className="px-2.5 py-1 rounded-full bg-amber-500/20 text-amber-300 font-bold text-[10px]">{ex.status}</span>
            </div>
          ))}
        </section>
      </div>
    </main>
  );
}
