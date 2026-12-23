import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { logoutPlatformOwnerAction } from "../platform-owner/actions";
import Link from "next/link";
import { withSuperAdminContext, schools, students, auditLogs, desc, eq } from "@nexelimu/db";
import { SaasBillingDrawer } from "./SaasBillingDrawer";
import { decryptIntegrations } from "@/lib/vault";
import { SchoolCredentialsDrawer } from "./SchoolCredentialsDrawer";
import {
  createSchoolAction,
  toggleSchoolModuleAction,
  toggleSchoolStatusAction,
} from "./actions";

export const dynamic = "force-dynamic";

export default async function SuperAdminPage() {
  const store = await cookies();
  if (!store.get("nexelimu_owner_session")?.value) {
    redirect("/platform-owner/login");
  }
  const { allSchools, allStudents, recentLogs } = await withSuperAdminContext(async (tx) => {
    const allSchools = await tx.select().from(schools).orderBy(desc(schools.createdAt));
    const allStudents = await tx.select({ schoolId: students.schoolId }).from(students).where(eq(students.isActive, true));
    const recentLogs = await tx.select().from(auditLogs).orderBy(desc(auditLogs.createdAt)).limit(10);
    return { allSchools, allStudents, recentLogs };
  });

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 p-6 md:p-10">
      <div className="max-w-7xl mx-auto space-y-8">
        <header className="flex flex-col md:flex-row md:items-center md:justify-between border-b border-slate-800 pb-6 gap-4">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
              Tier 1 Global Controller
            </span>
            <h1 className="text-3xl font-bold tracking-tight mt-1">Nexelimu Platform Console</h1>
            <p className="text-slate-400 text-sm mt-1">
              Multi-Tenant School Provisioning, Paid Module Entitlements &amp; Per-School Encrypted API Vault
            </p>
          </div>
          <div className="flex items-center gap-3">
            <form action={logoutPlatformOwnerAction}>
              <button type="submit" className="text-xs bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/40 text-rose-300 font-semibold px-3 py-2 rounded-xl cursor-pointer">
                Lock &amp; Sign Out
              </button>
            </form>
            <div className="bg-slate-900 border border-slate-800 rounded-xl px-4 py-3">
              <div className="text-xs text-slate-400">Total Schools</div>
              <div className="text-2xl font-bold text-white">{allSchools.length}</div>
            </div>
            <div className="bg-slate-900 border border-slate-800 rounded-xl px-4 py-3">
              <div className="text-xs text-slate-400">Active Tenants</div>
              <div className="text-2xl font-bold text-emerald-400">
                {allSchools.filter((s) => s.status === "ACTIVE").length}
              </div>
            </div>
          </div>
        </header>

        <section className="bg-slate-900/70 border border-slate-800 rounded-2xl p-6">
          <h2 className="text-lg font-semibold mb-4">Onboard New Kenyan School</h2>
          <form action={createSchoolAction} className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <input name="name" required placeholder="School Name (e.g., Starehe Boys Centre)" className="bg-slate-950 border border-slate-800 rounded-lg px-3.5 py-2.5 text-sm" />
            <input name="slug" required placeholder="Subdomain Slug (e.g., starehe-boys)" className="bg-slate-950 border border-slate-800 rounded-lg px-3.5 py-2.5 text-sm" />
            <input name="county" required placeholder="County (e.g., Nairobi, Kiambu, Nakuru)" className="bg-slate-950 border border-slate-800 rounded-lg px-3.5 py-2.5 text-sm" />
            <input name="knecCentreCode" placeholder="KNEC Centre Code (e.g., 20400001)" className="bg-slate-950 border border-slate-800 rounded-lg px-3.5 py-2.5 text-sm" />
            <input name="kemisInstitutionCode" placeholder="KEMIS Institution Code" className="bg-slate-950 border border-slate-800 rounded-lg px-3.5 py-2.5 text-sm" />
            <div className="grid grid-cols-2 gap-2">
              <select name="category" defaultValue="COMPREHENSIVE" className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-2.5 text-sm">
                <option value="COMPREHENSIVE">Comprehensive</option>
                <option value="ECDE">ECDE</option>
                <option value="PRIMARY">Primary</option>
                <option value="JUNIOR_SCHOOL">Junior School</option>
                <option value="SENIOR_SCHOOL">Senior School</option>
              </select>
              <select name="boardingStatus" defaultValue="MIXED" className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-2.5 text-sm">
                <option value="MIXED">Mixed</option>
                <option value="DAY">Day</option>
                <option value="BOARDING">Boarding</option>
              </select>
            </div>
            <div className="md:col-span-3 flex justify-end">
              <button type="submit" className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm px-5 py-2.5 rounded-lg cursor-pointer">
                + Provision School Tenant
              </button>
            </div>
          </form>
        </section>
        <section className="space-y-4">
          <h2 className="text-lg font-semibold">Provisioned Schools, Paid Modules &amp; API Vault</h2>
          <div className="grid grid-cols-1 gap-4">
            {allSchools.map((school) => {
              const cfg = decryptIntegrations(school.encryptedIntegrations);
              return (
                <div key={school.id} className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2.5">
                        <h3 className="font-bold text-lg text-white">{school.name}</h3>
                        <span className={`text-xs px-2.5 py-0.5 rounded-full font-medium ${school.status === "ACTIVE" ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30" : "bg-rose-500/15 text-rose-400 border border-rose-500/30"}`}>
                          {school.status}
                        </span>
                      </div>
                      <p className="text-xs text-slate-400 mt-1">
                        Slug: <span className="text-slate-200">{school.slug}.nexelimu.com</span> • County: <span className="text-slate-200">{school.county}</span> • {school.category} ({school.boardingStatus})
                        {school.knecCentreCode ? ` • KNEC: ${school.knecCentreCode}` : ""} •{" "}
                        <Link href={`/s/${school.slug}`} className="text-emerald-400 hover:underline font-semibold">Open School Workspace →</Link>
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {([["aiOcr", "AI / OCR"], ["boarding", "Boarding"], ["financeMpesa", "M-Pesa Finance"], ["smsAlerts", "SMS Alerts"], ["feeClearanceGate", "Fee Gate"]] as const).map(([key, label]) => {
                        const enabled = school.modules[key];
                        return (
                          <form key={key} action={toggleSchoolModuleAction.bind(null, school.id, key)}>
                            <button type="submit" className={`text-xs px-3 py-1.5 rounded-lg border font-medium cursor-pointer ${enabled ? "bg-indigo-500/20 border-indigo-500/50 text-indigo-300" : "bg-slate-950 border-slate-800 text-slate-500"}`}>
                              {enabled ? "✓ " : "+ "}{label}
                            </button>
                          </form>
                        );
                      })}
                      <form action={toggleSchoolStatusAction.bind(null, school.id)}>
                        <button type="submit" className="text-xs px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium cursor-pointer ml-2">
                          {school.status === "ACTIVE" ? "Suspend" : school.status === "PENDING_APPROVAL" ? "✓ Approve School" : "Activate"}
                        </button>
                      </form>
                    </div>
                  </div>
                  <SaasBillingDrawer
                    schoolId={school.id}
                    schoolName={school.name}
                    activeLearners={allStudents.filter((st) => st.schoolId === school.id).length}
                    rateKes={school.perStudentRateKes}
                    defaultPhone={school.billingContactPhone}
                    expiresAtIso={school.subscriptionExpiresAt ? school.subscriptionExpiresAt.toISOString() : null}
                  />
                  <SchoolCredentialsDrawer
                    schoolId={school.id}
                    schoolName={school.name}
                    summary={{
                      smsProvider: cfg.smsProvider,
                      hasSmsKey: Boolean(cfg.smsApiKey),
                      hasWaToken: Boolean(cfg.whatsappAccessToken),
                      mpesaShortcode: cfg.mpesaShortcode,
                      hasMpesaKey: Boolean(cfg.mpesaConsumerKey),
                    }}
                  />
                </div>
              );
            })}
          </div>
        </section>

        <section className="bg-slate-900/50 border border-slate-800 rounded-2xl p-6">
          <h2 className="text-lg font-semibold mb-3">Platform Audit Logs</h2>
          <div className="space-y-2 text-xs font-mono">
            {recentLogs.map((log) => (
              <div key={log.id} className="flex flex-col sm:flex-row sm:items-center justify-between bg-slate-950 border border-slate-800/80 rounded-lg px-3.5 py-2 text-slate-300">
                <span><strong className="text-emerald-400">[{log.action}]</strong> {JSON.stringify(log.metadata)}</span>
                <span className="text-slate-500">{new Date(log.createdAt).toLocaleString("en-KE")}</span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
