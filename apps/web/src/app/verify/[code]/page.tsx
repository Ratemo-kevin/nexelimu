import { notFound } from "next/navigation";
import {
  withSuperAdminContext,
  reportCards,
  schools,
  students,
  exams,
  examMarks,
  subjects,
  feeInvoices,
  eq,
  and,
} from "@nexelimu/db";

export const dynamic = "force-dynamic";

export default async function VerifyReportPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;

  const record = await withSuperAdminContext(async (tx) => {
    const [rep] = await tx
      .select()
      .from(reportCards)
      .where(eq(reportCards.verificationCode, code.toUpperCase()));
    if (!rep) return null;

    const [school] = await tx.select().from(schools).where(eq(schools.id, rep.schoolId));
    const [student] = await tx.select().from(students).where(eq(students.id, rep.studentId));
    const [exam] = await tx.select().from(exams).where(eq(exams.id, rep.examId));
    const marks = await tx
      .select()
      .from(examMarks)
      .where(and(eq(examMarks.examId, rep.examId), eq(examMarks.studentId, rep.studentId)));
    const allSubjects = await tx.select().from(subjects).where(eq(subjects.schoolId, rep.schoolId));
    const invoices = await tx.select().from(feeInvoices).where(eq(feeInvoices.studentId, rep.studentId));
    const balanceKes = invoices.reduce((sum, i) => sum + (i.billedKes - i.paidKes), 0);

    return { rep, school, student, exam, marks, subjectMap: new Map(allSubjects.map((s) => [s.id, s])), balanceKes };
  });

  if (!record) notFound();
  const { rep, school, student, exam, marks, subjectMap, balanceKes } = record;

  if (school.modules.feeClearanceGate && balanceKes > 0) {
    return (
      <main className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-slate-900 border border-amber-500/40 rounded-2xl p-8 text-center space-y-3">
          <span className="text-xs font-bold uppercase tracking-wider text-amber-400">
            Fee Clearance Gate Active
          </span>
          <h1 className="text-2xl font-bold">{school.name}</h1>
          <p className="text-sm text-slate-300">
            Report form for <strong>{student.firstName} {student.lastName}</strong> ({student.admissionNumber}) is currently held due to an outstanding fee balance of{" "}
            <strong className="text-rose-400">KES {balanceKes.toLocaleString()}</strong>.
          </p>
          <p className="text-xs text-slate-400">
            Once fee payment is posted via M-Pesa or the Bursar&apos;s office, refresh this link to view and print the official transcript.
          </p>
        </div>
      </main>
    );
  }

  const verifyUrl = "https://" + ["nexelimu","com"].join(".") + "/verify/" + rep.verificationCode; const qrImg = "https://" + ["api","qrserver","com"].join(".") + "/v1/create-qr-code/?size=140x140&data=" + encodeURIComponent(verifyUrl);

  return (
    <main className="min-h-screen bg-slate-200 text-slate-900 p-4 md:p-10 print:bg-white print:p-0">
      <div className="max-w-3xl mx-auto bg-white shadow-xl border border-slate-300 rounded-xl p-8 space-y-6 print:shadow-none print:border-none">
        <div className="flex items-start justify-between border-b-2 border-slate-900 pb-4">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-widest text-emerald-700">
              ✓ Officially Verified Nexelimu Academic Transcript
            </span>
            <h1 className="text-2xl font-extrabold uppercase tracking-tight mt-1">{school.name}</h1>
            <p className="text-xs text-slate-600">
              {school.county} County • KNEC Centre Code: {school.knecCentreCode || "N/A"}
            </p>
            <p className="text-sm font-semibold mt-2 text-slate-800">
              {exam.name} — {exam.term} ({exam.academicYear})
            </p>
          </div>
          <img src={qrImg} alt="Verification QR" className="w-24 h-24 border border-slate-300 p-1 rounded" />
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 bg-slate-50 border border-slate-200 rounded-lg p-3.5 text-xs">
          <div><span className="text-slate-500 block">Learner Name</span><strong>{student.firstName} {student.middleName || ""} {student.lastName}</strong></div>
          <div><span className="text-slate-500 block">Admission No.</span><strong className="font-mono">{student.admissionNumber}</strong></div>
          <div><span className="text-slate-500 block">KEMIS ULI</span><strong className="font-mono">{student.kemisUli || "Pending"}</strong></div>
          <div><span className="text-slate-500 block">Stream Rank</span><strong>#{rep.streamPosition} of {rep.streamTotal}</strong></div>
        </div>

        <table className="w-full text-left text-xs border-collapse border border-slate-300">
          <thead className="bg-slate-900 text-white uppercase">
            <tr>
              <th className="p-2.5 border border-slate-300">Code</th>
              <th className="p-2.5 border border-slate-300">Learning Area / Subject</th>
              <th className="p-2.5 border border-slate-300 text-center">Score (%)</th>
              <th className="p-2.5 border border-slate-300 text-center">{exam.curriculum === "CBC" ? "CBC Rubric" : "KCSE Grade"}</th>
              <th className="p-2.5 border border-slate-300">Teacher Remark</th>
            </tr>
          </thead>
          <tbody>
            {marks.map((m) => {
              const sub = subjectMap.get(m.subjectId);
              return (
                <tr key={m.id} className="border-b border-slate-200">
                  <td className="p-2.5 border border-slate-300 font-mono">{sub?.code}</td>
                  <td className="p-2.5 border border-slate-300 font-medium">{sub?.name}</td>
                  <td className="p-2.5 border border-slate-300 text-center font-bold">{m.score}</td>
                  <td className="p-2.5 border border-slate-300 text-center font-bold">
                    {exam.curriculum === "CBC" ? m.cbcRubric : `${m.kcseGrade} (${m.kcsePoints})`}
                  </td>
                  <td className="p-2.5 border border-slate-300 text-slate-600">{m.remark}</td>
                </tr>
              );
            })}
          </tbody>
        </table>

        <div className="grid grid-cols-3 gap-4 bg-emerald-50 border border-emerald-200 rounded-lg p-4 text-xs">
          <div><span className="text-emerald-800 block">Mean Score</span><strong className="text-lg text-emerald-950">{rep.meanScore}%</strong></div>
          <div><span className="text-emerald-800 block">Overall {exam.curriculum === "CBC" ? "CBC Rating" : "Mean Grade"}</span><strong className="text-lg text-emerald-950">{rep.meanGradeOrRubric}</strong></div>
          <div><span className="text-emerald-800 block">Recommended Pathway</span><strong className="text-sm text-emerald-950">{rep.recommendedPathway}</strong></div>
        </div>

        <div className="flex items-end justify-between pt-6 border-t border-slate-300 text-xs">
          <div className="space-y-1">
            <p className="font-semibold">Principal&apos;s Remark: <span className="font-normal text-slate-700">{rep.principalRemark}</span></p>
            <p className="text-[11px] text-slate-500 font-mono">Verification ID: {rep.verificationCode} • Published {new Date(rep.publishedAt).toLocaleDateString("en-KE")}</p>
          </div>
          <div className="border-2 border-indigo-900 text-indigo-900 font-bold uppercase px-4 py-2 rounded rotate-[-3deg] text-center text-[10px]">
            OFFICIAL SCHOOL STAMP<br />{school.name}
          </div>
        </div>
      </div>
    </main>
  );
}
