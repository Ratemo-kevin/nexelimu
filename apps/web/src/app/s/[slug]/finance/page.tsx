import Link from "next/link";
import { notFound } from "next/navigation";
import {
  withSuperAdminContext,
  withTenantContext,
  schools,
  students,
  studentGuardians,
  feeStructures,
  feeInvoices,
  feePayments,
  eq,
  desc,
} from "@nexelimu/db";
import { createFeeStructureAction, recordOrTriggerMpesaAction } from "./actions";

export const dynamic = "force-dynamic";

export default async function FinancePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [school] = await withSuperAdminContext((tx) => tx.select().from(schools).where(eq(schools.slug, slug)));
  if (!school) notFound();

  const data = await withTenantContext(school.id, async (tx) => {
    const allStudents = await tx.select().from(students).where(eq(students.isActive, true)).orderBy(students.admissionNumber);
    const guardians = await tx.select().from(studentGuardians);
    const structures = await tx.select().from(feeStructures).orderBy(desc(feeStructures.createdAt));
    const invoices = await tx.select().from(feeInvoices);
    const payments = await tx.select().from(feePayments).orderBy(desc(feePayments.createdAt)).limit(20);
    return { allStudents, guardians, structures, invoices, payments };
  });

  const studentMap = new Map(data.allStudents.map((s) => [s.id, s]));
  const guardianMap = new Map(data.guardians.map((g) => [g.studentId, g]));
  const invoiceMap = new Map(data.invoices.map((i) => [i.studentId, i]));

  const totalBilled = data.invoices.reduce((sum, i) => sum + i.billedKes, 0);
  const totalCollected = data.invoices.reduce((sum, i) => sum + i.paidKes, 0);

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 p-6 md:p-10">
      <div className="max-w-7xl mx-auto space-y-8">
        <header className="border-b border-slate-800 pb-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <Link href={`/s/${slug}`} className="text-xs text-slate-400 hover:text-white">
              ← Back to {school.name} Registry
            </Link>
            <h1 className="text-3xl font-bold mt-1">M-Pesa Finance &amp; Fee Clearance</h1>
            <p className="text-slate-400 text-sm">
              Daraja STK Push • Paybill Receipting • Report Card Fee Gate:{" "}
              <strong className={school.modules.feeClearanceGate ? "text-amber-400" : "text-emerald-400"}>
                {school.modules.feeClearanceGate ? "ACTIVE (Balances Hold Report Cards)" : "OFF (Open Access)"}
              </strong>
            </p>
          </div>
          <div className="flex gap-3 text-center">
            <div className="bg-slate-900 border border-slate-800 rounded-xl px-4 py-2">
              <div className="text-xs text-slate-400">Total Billed</div>
              <div className="text-lg font-bold">KES {totalBilled.toLocaleString()}</div>
            </div>
            <div className="bg-slate-900 border border-slate-800 rounded-xl px-4 py-2">
              <div className="text-xs text-emerald-400">Collected</div>
              <div className="text-lg font-bold text-emerald-400">KES {totalCollected.toLocaleString()}</div>
            </div>
          </div>
        </header>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <section className="bg-slate-900/70 border border-slate-800 rounded-2xl p-6 space-y-4">
            <h2 className="text-lg font-semibold">1. Term Fee Structure &amp; Auto-Billing</h2>
            <form action={createFeeStructureAction.bind(null, slug, school.id)} className="grid grid-cols-2 gap-3 text-xs">
              <input name="title" required placeholder="Title (e.g., Term 1 2026 Boarding Fees)" className="col-span-2 bg-slate-950 border border-slate-800 rounded-lg px-3 py-2" />
              <select name="term" className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-2">
                <option value="Term 1">Term 1</option>
                <option value="Term 2">Term 2</option>
                <option value="Term 3">Term 3</option>
              </select>
              <select name="boardingType" className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-2">
                <option value="BOARDING">Boarders</option>
                <option value="DAY">Day Scholars</option>
              </select>
              <input name="amountKes" type="number" required min={1} placeholder="Amount in KES (e.g., 35000)" className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-2" />
              <button type="submit" className="bg-indigo-500 hover:bg-indigo-400 text-white font-semibold py-2 rounded-lg cursor-pointer">
                Bill Matching Learners
              </button>
            </form>
            <div className="space-y-1.5 pt-2 text-xs">
              {data.structures.map((fs) => (
                <div key={fs.id} className="flex justify-between bg-slate-950 border border-slate-800 rounded-lg px-3 py-2">
                  <span><strong>{fs.title}</strong> ({fs.boardingType})</span>
                  <span className="font-mono text-emerald-400">KES {fs.amountKes.toLocaleString()}</span>
                </div>
              ))}
            </div>
          </section>

          <section className="bg-slate-900/70 border border-slate-800 rounded-2xl p-6 space-y-4">
            <h2 className="text-lg font-semibold">2. M-Pesa STK Push / Receipt Payment</h2>
            <form action={recordOrTriggerMpesaAction.bind(null, slug, school.id)} className="grid grid-cols-2 gap-3 text-xs">
              <select name="studentId" required className="col-span-2 bg-slate-950 border border-slate-800 rounded-lg px-3 py-2">
                <option value="">-- Select Learner --</option>
                {data.allStudents.map((s) => {
                  const g = guardianMap.get(s.id);
                  return (
                    <option key={s.id} value={s.id}>
                      {s.admissionNumber} — {s.firstName} {s.lastName} {g ? `(${g.phoneNumber})` : ""}
                    </option>
                  );
                })}
              </select>
              <select name="channel" className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-2">
                <option value="MPESA_STK">M-Pesa Express (STK Push)</option>
                <option value="MPESA_PAYBILL">M-Pesa Paybill Receipt</option>
                <option value="BANK_SLIP">Bank Deposit Slip</option>
                <option value="CASH">Cash Receipt</option>
              </select>
              <input name="amountKes" type="number" required min={1} placeholder="Amount KES (e.g., 15000)" className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-2" />
              <input name="payerPhone" placeholder="Parent Phone (+2547... for STK)" className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 font-mono" />
              <input name="mpesaReceiptNo" placeholder="M-Pesa Code (If Paybill/Bank)" className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 font-mono" />
              <button type="submit" className="col-span-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold py-2.5 rounded-lg cursor-pointer">
                Trigger STK Push / Post Fee Receipt
              </button>
            </form>
          </section>
        </div>

        <section className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4">
          <h2 className="text-lg font-semibold">3. Learner Fee Balances &amp; Recent M-Pesa Receipts</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="uppercase text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="py-2 px-3">Adm No.</th>
                  <th className="py-2 px-3">Learner</th>
                  <th className="py-2 px-3">Billed (KES)</th>
                  <th className="py-2 px-3">Paid (KES)</th>
                  <th className="py-2 px-3">Balance (KES)</th>
                  <th className="py-2 px-3">Clearance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {data.allStudents.map((st) => {
                  const inv = invoiceMap.get(st.id);
                  const billed = inv?.billedKes || 0;
                  const paid = inv?.paidKes || 0;
                  const bal = billed - paid;
                  return (
                    <tr key={st.id}>
                      <td className="py-2 px-3 font-mono text-emerald-400">{st.admissionNumber}</td>
                      <td className="py-2 px-3 font-medium text-white">{st.firstName} {st.lastName}</td>
                      <td className="py-2 px-3 font-mono">{billed.toLocaleString()}</td>
                      <td className="py-2 px-3 font-mono text-emerald-400">{paid.toLocaleString()}</td>
                      <td className={`py-2 px-3 font-mono font-bold ${bal > 0 ? "text-rose-400" : "text-emerald-400"}`}>{bal.toLocaleString()}</td>
                      <td className="py-2 px-3">
                        <span className={`px-2 py-0.5 rounded-full font-semibold ${bal <= 0 ? "bg-emerald-500/15 text-emerald-400" : "bg-rose-500/15 text-rose-400"}`}>
                          {bal <= 0 ? "CLEARED ✓" : "BALANCE DUE"}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="pt-4 border-t border-slate-800 space-y-2">
            <h3 className="text-xs font-semibold uppercase text-slate-400">Recent Fee Receipts &amp; M-Pesa Logs</h3>
            {data.payments.map((pay) => {
              const st = studentMap.get(pay.studentId);
              return (
                <div key={pay.id} className="flex flex-wrap justify-between bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs">
                  <span>
                    <strong className="font-mono text-emerald-400">{pay.mpesaReceiptNo}</strong> • {st?.admissionNumber} {st?.firstName} ({pay.channel})
                  </span>
                  <span className="font-mono">
                    KES {pay.amountKes.toLocaleString()} • <strong className="text-amber-300">{pay.status}</strong>
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </main>
  );
}
