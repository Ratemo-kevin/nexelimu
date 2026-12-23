import Link from "next/link";
import { notFound } from "next/navigation";
import {
  withSuperAdminContext,
  withTenantContext,
  schools,
  students,
  studentGuardians,
  attendanceRecords,
  exeatPasses,
  schoolCirculars,
  messageLogs,
  eq,
  desc,
} from "@nexelimu/db";
import { uploadCircularAction, retryMessageAction } from "./actions";
import { OneClickMessenger, ContactCandidate } from "./OneClickMessenger";
import { getProviderReadiness } from "@/lib/messaging";
import { decryptIntegrations } from "@/lib/vault";

export const dynamic = "force-dynamic";

export default async function CommunicationsPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [school] = await withSuperAdminContext((tx) => tx.select().from(schools).where(eq(schools.slug, slug)));
  if (!school) notFound();

  const readiness = getProviderReadiness(decryptIntegrations(school.encryptedIntegrations));

  const data = await withTenantContext(school.id, async (tx) => {
    const allStudents = await tx.select().from(students).where(eq(students.isActive, true)).orderBy(students.admissionNumber);
    const guardians = await tx.select().from(studentGuardians);
    const absents = await tx.select().from(attendanceRecords).where(eq(attendanceRecords.status, "ABSENT"));
    const activeExeats = await tx.select().from(exeatPasses).where(eq(exeatPasses.status, "ACTIVE_OUT"));
    const circulars = await tx.select().from(schoolCirculars).orderBy(desc(schoolCirculars.createdAt));
    const logs = await tx.select().from(messageLogs).orderBy(desc(messageLogs.createdAt)).limit(20);
    return { allStudents, guardians, absents, activeExeats, circulars, logs };
  });

  const guardianMap = new Map(data.guardians.map((g) => [g.studentId, g]));
  const absentSet = new Set(data.absents.map((a) => a.studentId));
  const exeatSet = new Set(data.activeExeats.map((e) => e.studentId));

  const contacts: ContactCandidate[] = data.allStudents.map((s) => {
    const g = guardianMap.get(s.id);
    const contextTag = absentSet.has(s.id) ? "ABSENT TODAY" : exeatSet.has(s.id) ? "EXEAT OUT" : undefined;
    return {
      studentId: s.id,
      admissionNumber: s.admissionNumber,
      studentName: `${s.firstName} ${s.lastName}`,
      guardianName: g?.fullName || "Parent/Guardian",
      guardianPhone: g?.phoneNumber || "",
      contextTag,
    };
  });

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 p-6 md:p-10">
      <div className="max-w-7xl mx-auto space-y-8">
        <header className="border-b border-slate-800 pb-5">
          <Link href={`/s/${slug}`} className="text-xs text-slate-400 hover:text-white">
            ← Back to {school.name} Registry
          </Link>
          <h1 className="text-3xl font-bold mt-1">Communications, Newsletters &amp; Parent Alerts</h1>
          <p className="text-slate-400 text-sm">
            Upload &amp; Download School Circulars • Auditable SMS &amp; WhatsApp Guardian Dispatch
          </p>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <section className="bg-slate-900/70 border border-slate-800 rounded-2xl p-6 space-y-4">
            <h2 className="text-lg font-semibold">1. One-Click Guardian SMS &amp; WhatsApp</h2>
            <OneClickMessenger
              slug={slug}
              schoolId={school.id}
              schoolName={school.name}
              contacts={contacts}
              smsReady={readiness.smsConfigured}
              waReady={readiness.whatsappConfigured}
            />
          </section>

          <section className="bg-slate-900/70 border border-slate-800 rounded-2xl p-6 space-y-4">
            <h2 className="text-lg font-semibold">2. Upload &amp; Download Newsletters / Circulars</h2>
            <form action={uploadCircularAction.bind(null, slug, school.id)} className="space-y-3 text-xs">
              <div className="grid grid-cols-3 gap-2">
                <input name="title" required placeholder="Document Title (e.g., Term 2 Newsletter)" className="col-span-2 bg-slate-950 border border-slate-800 rounded-lg px-3 py-2" />
                <select name="category" className="bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-2">
                  <option value="NEWSLETTER">Newsletter</option>
                  <option value="CIRCULAR">Circular</option>
                  <option value="FEE_STRUCTURE">Fee Structure</option>
                  <option value="TIMETABLE">Exam Timetable</option>
                </select>
              </div>
              <input name="summary" placeholder="Brief summary for parents & learners..." className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2" />
              <input name="file" type="file" required accept=".pdf,.png,.jpg,.jpeg,.doc,.docx" className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-slate-300" />
              <button type="submit" className="w-full bg-indigo-500 hover:bg-indigo-400 text-white font-semibold py-2.5 rounded-lg cursor-pointer">
                ↑ Publish &amp; Host Circular for Download
              </button>
            </form>

            <div className="space-y-2 pt-3 border-t border-slate-800">
              {data.circulars.length === 0 ? (
                <p className="text-xs text-slate-400">No newsletters or circulars uploaded yet.</p>
              ) : (
                data.circulars.map((c) => (
                  <div key={c.id} className="flex items-center justify-between bg-slate-950 border border-slate-800 rounded-xl p-3 text-xs">
                    <div>
                      <span className="text-[10px] font-bold uppercase text-indigo-400 mr-2">[{c.category}]</span>
                      <strong className="text-white">{c.title}</strong>
                      <div className="text-slate-500 mt-0.5">{c.fileName} • {new Date(c.createdAt).toLocaleDateString("en-KE")}</div>
                    </div>
                    <a href={c.fileUrl} download={c.fileName} target="_blank" rel="noreferrer" className="bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/40 font-semibold px-3 py-1.5 rounded-lg">
                      ↓ Download
                    </a>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>

        <section className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-3">
          <h2 className="text-lg font-semibold">3. Outgoing SMS &amp; WhatsApp Delivery Audit Log</h2>
          {data.logs.length === 0 ? (
            <p className="text-xs text-slate-400">No parent messages dispatched yet.</p>
          ) : (
            <div className="space-y-2 text-xs">
              {data.logs.map((log) => (
                <div key={log.id} className="flex flex-col md:flex-row md:items-center justify-between gap-2 bg-slate-950 border border-slate-800 rounded-xl p-3">
                  <div>
                    <span className="font-bold text-indigo-400 mr-2">[{log.channel}]</span>
                    <strong className="text-white">{log.recipientName}</strong> ({log.recipientPhone}):{" "}
                    <span className="text-slate-300">&ldquo;{log.body}&rdquo;</span>
                    {log.errorReason && <div className="text-amber-400 text-[11px] mt-0.5">{log.errorReason}</div>}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className={`px-2.5 py-0.5 rounded-full font-semibold ${log.status === "SENT_VERIFIED" ? "bg-emerald-500/15 text-emerald-400" : log.status === "FAILED" ? "bg-rose-500/15 text-rose-400" : "bg-amber-500/15 text-amber-300"}`}>
                      {log.status}
                    </span>
                    {log.status === "FAILED" && (
                      <form action={retryMessageAction.bind(null, slug, school.id, log.id)}>
                        <button type="submit" className="text-xs bg-slate-800 hover:bg-slate-700 px-2.5 py-1 rounded cursor-pointer">
                          Retry ({log.retryCount})
                        </button>
                      </form>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
