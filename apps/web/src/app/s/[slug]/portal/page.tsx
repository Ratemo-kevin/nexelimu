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
  feeInvoices,
  feePayments,
  attendanceRecords,
  schoolCirculars,
  eq,
  and,
  desc,
} from "@nexelimu/db";
import { getSession } from "@/lib/auth";
import { recordOrTriggerMpesaAction } from "../finance/actions";

export const dynamic = "force-dynamic";

export default async function StudentParentPortalPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const session = await getSession();
  if (!session || session.schoolSlug !== slug) {
    redirect("/login");
  }

  const [school] = await withSuperAdminContext((tx) =>
    tx.select().from(schools).where(eq(schools.slug, slug))
  );
  if (!school) notFound();

  const [userRecord] = await withSuperAdminContext((tx) =>
    tx.select().from(appUsers).where(eq(appUsers.id, session.userId))
  );

  const data = await withTenantContext(school.id, async (tx) => {
    const circulars = await tx.select().from(schoolCirculars).orderBy(desc(schoolCirculars.createdAt)).limit(10);
    if (!userRecord?.studentId) {
      return { student: null, reports: [], examMap: new Map(), billed: 0, paid: 0, payments: [], attendance: [], circulars };
    }

    const [student] = await tx.select().from(students).where(eq(students.id, userRecord.studentId));
    const reports = await tx
      .select()
      .from(reportCards)
      .where(eq(reportCards.studentId, userRecord.studentId))
      .orderBy(desc(reportCards.publishedAt));
    const allExams = await tx.select().from(exams);
    const invoices = await tx.select().from(feeInvoices).where(eq(feeInvoices.studentId, userRecord.studentId));
    const payments = await tx
      .select()
      .from(feePayments)
      .where(eq(feePayments.studentId, userRecord.studentId))
      .orderBy(desc(feePayments.createdAt))
      .limit(8);
    const attendance = await tx
      .select()
      .from(attendanceRecords)
      .where(eq(attendanceRecords.studentId, userRecord.studentId))
      .orderBy(desc(attendanceRecords.updatedAt))
      .limit(10);

    const billed = invoices.reduce((s, i) => s + i.billedKes, 0);
    const paid = invoices.reduce((s, i) => s + i.paidKes, 0);

    return {
      student,
      reports,
      examMap: new Map(allExams.map((e) => [e.id, e])),
      billed,
      paid,
      payments,
      attendance,
      circulars,
    };
  });

  const balance = data.billed - data.paid;

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 p-6 md:p-10">
      <div className="max-w-6xl mx-auto space-y-8">
        <header className="border-b border-slate-800 pb-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">
              Learner &amp; Guardian Portal
            </span>
            <h1 className="text-3xl font-bold mt-1">
              {data.student ? `${data.student.firstName} ${data.student.lastName}` : session.fullName}
            </h1>
            <p className="text-xs text-slate-400 mt-1">
              {school.name} • Admission No:{" "}
              <strong className="font-mono text-emerald-400">
                {data.student?.admissionNumber || "Pending Admission Link"}
              </strong>{" "}
              • KEMIS ULI: <strong className="font-mono">{data.student?.kemisUli || "Pending"}</strong>
            </p>
          </div>
          <div className="bg-slate-900 border border-slate-800 rounded-2xl px-5 py-3 text-right">
            <div className="text-xs text-slate-400">Current Fee Balance</div>
            <div className={`text-2xl font-extrabold font-mono ${balance > 0 ? "text-rose-400" : "text-emerald-400"}`}>
              KES {balance.toLocaleString()}
            </div>
          </div>
        </header>

        {!data.student ? (
          <div className="bg-amber-500/15 border border-amber-500/40 rounded-2xl p-6 text-sm text-amber-200">
            Your account is approved, and your school&apos;s ICT office is linking your Admission Number to your learner profile. Once linked, your report forms and fee statements will appear automatically below.
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* 1. Official QR Report Forms */}
            <section className="bg-slate-900/70 border border-slate-800 rounded-2xl p-6 space-y-4">
              <h2 className="text-lg font-semibold">1. Official Term Report Forms</h2>
              {data.reports.length === 0 ? (
                <p className="text-xs text-slate-400">No published report forms available yet.</p>
              ) : (
                <div className="space-y-2.5 text-xs">
                  {data.reports.map((rep) => {
                    const ex = data.examMap.get(rep.examId);
                    return (
                      <div key={rep.id} className="flex items-center justify-between bg-slate-950 border border-slate-800 rounded-xl p-3.5">
                        <div>
                          <strong className="text-white block">{ex?.name || "Term Exam"}</strong>
                          <span className="text-slate-400">
                            Mean: <strong className="text-emerald-400">{rep.meanScore}%</strong> ({rep.meanGradeOrRubric}) • Rank #{rep.streamPosition}/{rep.streamTotal}
                          </span>
                        </div>
                        <Link
                          href={`/verify/${rep.verificationCode}`}
                          target="_blank"
                          className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold px-3.5 py-2 rounded-lg"
                        >
                          Open Report →
                        </Link>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* 2. Pay School Fees via M-Pesa Express STK Push */}
            <section className="bg-slate-900/70 border border-slate-800 rounded-2xl p-6 space-y-4">
              <h2 className="text-lg font-semibold">2. Instant M-Pesa Fee Payment</h2>
              <div className="grid grid-cols-3 gap-2 text-center text-xs bg-slate-950 border border-slate-800 rounded-xl p-3">
                <div><span className="text-slate-400 block">Billed</span><strong className="font-mono">KES {data.billed.toLocaleString()}</strong></div>
                <div><span className="text-slate-400 block">Paid</span><strong className="font-mono text-emerald-400">KES {data.paid.toLocaleString()}</strong></div>
                <div><span className="text-slate-400 block">Balance</span><strong className="font-mono text-rose-400">KES {balance.toLocaleString()}</strong></div>
              </div>
              <form action={recordOrTriggerMpesaAction.bind(null, slug, school.id)} className="grid grid-cols-2 gap-2.5 text-xs">
                <input type="hidden" name="studentId" value={data.student.id} />
                <input type="hidden" name="channel" value="MPESA_STK" />
                <input name="payerPhone" required placeholder="M-Pesa Phone (+2547...)" className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 font-mono" />
                <input name="amountKes" type="number" required min={1} defaultValue={balance > 0 ? balance : 1000} placeholder="Amount KES" className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 font-mono" />
                <button type="submit" className="col-span-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold py-2.5 rounded-lg cursor-pointer">
                  📲 Send M-Pesa STK Push to Phone
                </button>
              </form>
              <div className="space-y-1.5 pt-2 border-t border-slate-800 text-xs">
                {data.payments.map((p) => (
                  <div key={p.id} className="flex justify-between text-slate-300">
                    <span className="font-mono text-emerald-400">{p.mpesaReceiptNo}</span>
                    <span>KES {p.amountKes.toLocaleString()} ({p.status})</span>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {/* 3. School Circulars & Newsletters */}
        <section className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-3">
          <h2 className="text-lg font-semibold">3. School Circulars &amp; Newsletters</h2>
          {data.circulars.length === 0 ? (
            <p className="text-xs text-slate-400">No newsletters or circulars published yet.</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              {data.circulars.map((c) => (
                <div key={c.id} className="flex items-center justify-between bg-slate-950 border border-slate-800 rounded-xl p-3">
                  <div>
                    <span className="text-[10px] font-bold uppercase text-indigo-400 mr-2">[{c.category}]</span>
                    <strong className="text-white">{c.title}</strong>
                  </div>
                  <a href={c.fileUrl} download={c.fileName} target="_blank" rel="noreferrer" className="bg-indigo-500/20 text-indigo-300 border border-indigo-500/40 px-3 py-1 rounded-lg font-semibold">
                    ↓ Download
                  </a>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
