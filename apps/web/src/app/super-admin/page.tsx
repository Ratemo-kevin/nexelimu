import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { withSuperAdminContext, schools, students, auditLogs, appUsers, eq, desc, sql } from "@nexelimu/db";
import { createSchoolAction, toggleSchoolModuleAction, toggleSchoolStatusAction, approvePendingSchoolAction } from "./actions";
import { logoutPlatformOwnerAction } from "../platform-owner/actions";
import { SchoolCredentialsDrawer } from "./SchoolCredentialsDrawer";
import { SaasBillingDrawer } from "./SaasBillingDrawer";
import { SuperAdminTabs } from "./SuperAdminTabs";

export const dynamic = "force-dynamic";

export default async function SuperAdminPage() {
  const store = await cookies();
  if (!store.get("nexelimu_owner_session")?.value) redirect("/platform-owner/login");

  const { allSchools, logs, countMap, adminMap } = await withSuperAdminContext(async (tx) => {
    const s = await tx.select().from(schools).orderBy(desc(schools.createdAt));
    const l = await tx.select().from(auditLogs).orderBy(desc(auditLogs.createdAt)).limit(20);
    const counts = await tx.select({ schoolId: students.schoolId, total: sql<number>`count(*)::int` }).from(students).groupBy(students.schoolId);
    const admins = await tx.select().from(appUsers).where(eq(appUsers.role, "MAIN_ADMIN"));
    return { allSchools: s, logs: l, countMap: new Map(counts.map((c) => [c.schoolId, c.total])), adminMap: new Map(admins.filter((a) => a.schoolId).map((a) => [a.schoolId!, a])) };
  });

  const pendingSchools = allSchools.filter((s) => s.status === "PENDING_APPROVAL");
  const provisionedSchools = allSchools.filter((s) => s.status !== "PENDING_APPROVAL");

  const pendingSection = (
    <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {pendingSchools.length === 0 ? (
        <div className="col-span-2 bg-slate-900/60 border border-slate-800 rounded-2xl p-8 text-center text-xs text-slate-400">
          ✓ No pending school applications. Registrations from <span className="font-mono text-white">/register-school</span> appear here.
        </div>
      ) : pendingSchools.map((sc) => {
        const app = adminMap.get(sc.id);
        return (
          <div key={sc.id} className="bg-slate-900 border border-amber-500/40 rounded-2xl p-5 space-y-3">
            <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300">Pending Approval</span>
            <h3 className="text-lg font-bold text-white">{sc.name}</h3>
            <p className="text-xs text-slate-400">Code: <strong className="font-mono text-emerald-400">{sc.slug}</strong> • County: {sc.county}</p>
            {app && <p className="text-xs bg-slate-950 border border-slate-800 rounded-xl p-3 text-slate-300">Applicant: <strong>{app.fullName}</strong> ({app.email})</p>}
            <div className="flex gap-2">
              <form action={approvePendingSchoolAction.bind(null, sc.id)} className="flex-1"><button type="submit" className="w-full bg-emerald-500 text-slate-950 font-bold text-xs py-2.5 rounded-xl cursor-pointer">✓ Approve School</button></form>
              <form action={toggleSchoolStatusAction.bind(null, sc.id)}><button type="submit" className="bg-rose-500/20 text-rose-300 text-xs px-4 py-2.5 rounded-xl cursor-pointer">Suspend</button></form>
            </div>
          </div>
        );
      })}
    </section>
  );

  const schoolsSection = (
    <section className="space-y-4">
      {provisionedSchools.map((sc) => {
        const mods = (sc.modules || {}) as Record<string, boolean>;
        const integ = ((sc as Record<string, unknown>).integrations || {}) as Record<string, string>;
        const learnerCount = countMap.get(sc.id) || 0;
        const rate = sc.perStudentRateKes || 150;
        const estBill = Math.max(1000, learnerCount * rate);
        const daysLeft = sc.subscriptionExpiresAt ? Math.max(0, Math.ceil((new Date(sc.subscriptionExpiresAt).getTime() - Date.now()) / 86400000)) : 0;
        return (
          <div key={sc.id} className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-white">{sc.name} <span className={`ml-2 text-[10px] px-2 py-0.5 rounded-full ${sc.status === "ACTIVE" ? "bg-emerald-500/20 text-emerald-300" : "bg-rose-500/20 text-rose-300"}`}>{sc.status}</span></h3>
                <p className="text-xs text-slate-400">Code: <span className="font-mono text-emerald-400">{sc.slug}</span> • {sc.county} • {sc.category}</p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(["aiOcr", "boarding", "financeMpesa", "smsAlerts", "feeClearanceGate"] as const).map((k) => (
                  <form key={k} action={toggleSchoolModuleAction.bind(null, sc.id, k)}>
                    <button type="submit" className={`text-xs px-2.5 py-1 rounded-lg border cursor-pointer ${mods[k] ? "bg-indigo-500/20 border-indigo-500/50 text-indigo-200" : "bg-slate-950 border-slate-800 text-slate-500"}`}>{mods[k] ? "✓ " : "+ "}{k}</button>
                  </form>
                ))}
                <form action={toggleSchoolStatusAction.bind(null, sc.id)}>
                  <button type="submit" className="text-xs px-3 py-1 rounded-lg bg-rose-500/20 text-rose-300 cursor-pointer">{sc.status === "ACTIVE" ? "Suspend" : "Activate"}</button>
                </form>
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-800 text-xs text-slate-400">
              <span>License: <strong className="text-emerald-300">{daysLeft}d</strong> • Learners: <strong className="text-white">{learnerCount}</strong> • Bill: <strong className="text-emerald-400 font-mono">KES {estBill.toLocaleString()}</strong></span>
              <div className="flex gap-4">
                <SaasBillingDrawer schoolId={sc.id} schoolName={sc.name} activeLearners={learnerCount} rateKes={rate} defaultPhone={((sc as Record<string, unknown>).ownerPhone as string) || null} expiresAtIso={sc.subscriptionExpiresAt ? new Date(sc.subscriptionExpiresAt).toISOString() : null} />
                <SchoolCredentialsDrawer schoolId={sc.id} schoolName={sc.name} summary={{ smsProvider: integ.smsProvider, hasSmsKey: Boolean(integ.smsApiKeyEnc), hasWaToken: Boolean(integ.waTokenEnc), mpesaShortcode: integ.mpesaShortcode, hasMpesaKey: Boolean(integ.mpesaConsumerKeyEnc) }} />
              </div>
            </div>
          </div>
        );
      })}
    </section>
  );

  const onboardSection = (
    <form action={createSchoolAction} className="bg-slate-900 border border-slate-800 rounded-2xl p-6 grid grid-cols-1 md:grid-cols-2 gap-3 text-sm max-w-2xl">
      <input name="name" required placeholder="School Name *" className="bg-slate-950 border border-slate-800 rounded-lg px-3.5 py-2.5" />
      <input name="slug" required placeholder="School Code (e.g. starehe-boys) *" className="bg-slate-950 border border-slate-800 rounded-lg px-3.5 py-2.5 font-mono" />
      <input name="county" required placeholder="County *" className="bg-slate-950 border border-slate-800 rounded-lg px-3.5 py-2.5" />
      <input name="knecCentreCode" placeholder="KNEC Centre Code" className="bg-slate-950 border border-slate-800 rounded-lg px-3.5 py-2.5" />
      <select name="category" className="bg-slate-950 border border-slate-800 rounded-lg px-3.5 py-2.5"><option value="COMPREHENSIVE">Comprehensive</option><option value="SENIOR_SCHOOL">Senior School</option><option value="PRIMARY">Primary</option></select>
      <select name="boardingType" className="bg-slate-950 border border-slate-800 rounded-lg px-3.5 py-2.5"><option value="MIXED">Mixed</option><option value="BOARDING">Boarding</option><option value="DAY">Day</option></select>
      <button type="submit" className="md:col-span-2 bg-emerald-500 text-slate-950 font-bold py-2.5 rounded-xl cursor-pointer">+ Provision School Tenant</button>
    </form>
  );

  const auditSection = (
    <section className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-2 text-xs">
      {logs.map((l) => <div key={l.id} className="flex justify-between border-b border-slate-800/60 pb-2 text-slate-300"><span><strong className="text-indigo-400">[{l.action}]</strong> {JSON.stringify(l.metadata)}</span><span className="text-slate-500">{new Date(l.createdAt).toLocaleString("en-KE")}</span></div>)}
    </section>
  );

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 p-6 md:p-10">
      <div className="max-w-6xl mx-auto space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-5">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">Tier 1 Global Controller</span>
            <h1 className="text-2xl font-bold mt-1">Nexelimu Platform Console</h1>
          </div>
          <form action={logoutPlatformOwnerAction}><button type="submit" className="text-xs bg-rose-500/20 border border-rose-500/40 text-rose-300 font-semibold px-3.5 py-2 rounded-xl cursor-pointer">Lock &amp; Sign Out</button></form>
        </header>
        <SuperAdminTabs pendingCount={pendingSchools.length} schoolsCount={provisionedSchools.length} pendingSection={pendingSection} schoolsSection={schoolsSection} onboardSection={onboardSection} auditSection={auditSection} />
      </div>
    </main>
  );
}
