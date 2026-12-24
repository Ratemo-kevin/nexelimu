import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  withSuperAdminContext,
  withTenantContext,
  schools,
  students,
  dormitories,
  dormAllocations,
  exeatPasses,
  sickbayVisits,
  eq,
  desc,
} from "@nexelimu/db";
import {
  createDormAction,
  assignBedAction,
  issueExeatAction,
  returnExeatAction,
  admitSickbayAction,
  dischargeSickbayAction,
} from "./actions";

export const dynamic = "force-dynamic";

export default async function BoardingPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const session = await getSession();
  if (!session || session.schoolSlug !== slug) redirect("/login");
  if (session.role === "STUDENT") redirect(`/s/${slug}/portal`);
  const [school] = await withSuperAdminContext((tx) => tx.select().from(schools).where(eq(schools.slug, slug)));
  if (!school) notFound();

  const data = await withTenantContext(school.id, async (tx) => {
    const allStudents = await tx.select().from(students).where(eq(students.isActive, true)).orderBy(students.admissionNumber);
    const allDorms = await tx.select().from(dormitories).where(eq(dormitories.schoolId, school.id)).orderBy(dormitories.name);
    const allocations = await tx.select().from(dormAllocations);
    const passes = await tx.select().from(exeatPasses).where(eq(exeatPasses.schoolId, school.id)).orderBy(desc(exeatPasses.createdAt)).limit(20);
    const visits = await tx.select().from(sickbayVisits).orderBy(desc(sickbayVisits.admittedAt)).limit(20);
    return { allStudents, allDorms, allocations, passes, visits };
  });

  const studentMap = new Map(data.allStudents.map((s) => [s.id, s]));
  const dormMap = new Map(data.allDorms.map((d) => [d.id, d]));

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 p-6 md:p-10">
      <div className="max-w-7xl mx-auto space-y-8">
        <header className="border-b border-slate-800 pb-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <Link href={`/s/${slug}`} className="text-xs text-slate-400 hover:text-white">
              ← Back to {school.name} Registry
            </Link>
            <h1 className="text-3xl font-bold mt-1">Boarding, Exeat &amp; Sickbay Control</h1>
            <p className="text-slate-400 text-sm">House Allocations • Digital Gate Passes • Auto-Synced with Daily Attendance</p>
          </div>
          <div className="flex gap-3 text-center">
            <div className="bg-slate-900 border border-slate-800 rounded-xl px-4 py-2">
              <div className="text-xs text-amber-400">Active Exeats Out</div>
              <div className="text-xl font-bold">{data.passes.filter((p) => p.status === "ACTIVE_OUT").length}</div>
            </div>
            <div className="bg-slate-900 border border-slate-800 rounded-xl px-4 py-2">
              <div className="text-xs text-cyan-400">In Sickbay</div>
              <div className="text-xl font-bold">{data.visits.filter((v) => v.status === "IN_SICKBAY").length}</div>
            </div>
          </div>
        </header>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <section className="bg-slate-900/70 border border-slate-800 rounded-2xl p-5 space-y-4">
            <h2 className="text-base font-semibold">1. Houses / Dormitories</h2>
            <form action={createDormAction.bind(null, slug, school.id)} className="grid grid-cols-3 gap-2">
              <input name="name" required placeholder="House Name" className="col-span-2 bg-slate-950 border border-slate-800 rounded-lg px-3 py-1.5 text-xs" />
              <input name="capacity" type="number" defaultValue={60} className="bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs" />
              <select name="gender" className="col-span-2 bg-slate-950 border border-slate-800 rounded-lg px-3 py-1.5 text-xs">
                <option value="MALE">Boys House</option>
                <option value="FEMALE">Girls House</option>
              </select>
              <button type="submit" className="bg-indigo-500 hover:bg-indigo-400 text-white font-semibold text-xs py-1.5 rounded-lg cursor-pointer">
                + Add
              </button>
            </form>

            <form action={assignBedAction.bind(null, slug, school.id)} className="space-y-2 pt-3 border-t border-slate-800">
              <div className="text-xs font-semibold text-slate-400">Assign Learner Bed</div>
              <select name="studentId" required className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-1.5 text-xs">
                <option value="">-- Select Learner --</option>
                {data.allStudents.map((s) => (
                  <option key={s.id} value={s.id}>{s.admissionNumber} — {s.firstName} {s.lastName}</option>
                ))}
              </select>
              <div className="grid grid-cols-3 gap-2">
                <select name="dormId" required className="col-span-2 bg-slate-950 border border-slate-800 rounded-lg px-3 py-1.5 text-xs">
                  <option value="">-- House --</option>
                  {data.allDorms.map((d) => (
                    <option key={d.id} value={d.id}>{d.name}</option>
                  ))}
                </select>
                <input name="bedNumber" placeholder="Bed #" className="bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs" />
              </div>
              <button type="submit" className="w-full bg-slate-800 hover:bg-slate-700 text-white font-semibold text-xs py-1.5 rounded-lg cursor-pointer">
                Assign Bed
              </button>
            </form>

            <div className="space-y-1.5 pt-2 text-xs">
              {data.allocations.map((a) => {
                const st = studentMap.get(a.studentId);
                const dm = dormMap.get(a.dormId);
                return (
                  <div key={a.id} className="flex justify-between bg-slate-950 border border-slate-800 rounded px-2.5 py-1.5">
                    <span>{st?.admissionNumber} {st?.firstName}</span>
                    <span className="text-indigo-300">{dm?.name} {a.bedNumber ? `• Bed ${a.bedNumber}` : ""}</span>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="bg-slate-900/70 border border-slate-800 rounded-2xl p-5 space-y-4">
            <h2 className="text-base font-semibold">2. Digital Exeat / Gate Pass</h2>
            <form action={issueExeatAction.bind(null, slug, school.id)} className="space-y-2.5 text-xs">
              <select name="studentId" required className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2">
                <option value="">-- Select Learner --</option>
                {data.allStudents.map((s) => (
                  <option key={s.id} value={s.id}>{s.admissionNumber} — {s.firstName} {s.lastName}</option>
                ))}
              </select>
              <input name="reason" required placeholder="Reason (e.g., Medical Review, Family Event)" className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2" />
              <input name="pickedBy" required placeholder="Picked By (Parent Name & National ID)" className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2" />
              <div>
                <label className="text-slate-400 block mb-1">Expected Return Date &amp; Time</label>
                <input name="expectedReturnAt" type="datetime-local" required className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2" />
              </div>
              <button type="submit" className="w-full bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold py-2 rounded-lg cursor-pointer">
                Issue Gate Pass &amp; Mark Exeat in Roll Call
              </button>
            </form>

            <div className="space-y-2 pt-2">
              {data.passes.map((p) => {
                const st = studentMap.get(p.studentId);
                return (
                  <div key={p.id} className="bg-slate-950 border border-slate-800 rounded-lg p-3 text-xs space-y-1">
                    <div className="flex justify-between font-semibold">
                      <span className="font-mono text-amber-400">{p.passCode} • {st?.firstName} {st?.lastName}</span>
                      <span className={p.status === "ACTIVE_OUT" ? "text-rose-400" : "text-emerald-400"}>{p.status}</span>
                    </div>
                    <div className="text-slate-400">{p.reason} • Picked by: {p.pickedBy}</div>
                    {p.status === "ACTIVE_OUT" && (
                      <form action={returnExeatAction.bind(null, slug, school.id, p.id)} className="pt-1">
                        <button type="submit" className="text-[11px] bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 px-2.5 py-1 rounded cursor-pointer">
                          ✓ Gate Check-In (Mark Returned)
                        </button>
                      </form>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
          <section className="bg-slate-900/70 border border-slate-800 rounded-2xl p-5 space-y-4">
            <h2 className="text-base font-semibold">3. Sickbay &amp; Medical Log</h2>
            <form action={admitSickbayAction.bind(null, slug, school.id)} className="space-y-2.5 text-xs">
              <select name="studentId" required className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2">
                <option value="">-- Select Learner --</option>
                {data.allStudents.map((s) => (
                  <option key={s.id} value={s.id}>{s.admissionNumber} — {s.firstName} {s.lastName}</option>
                ))}
              </select>
              <input name="complaint" required placeholder="Symptoms / Complaint (e.g., Fever, Headache)" className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2" />
              <input name="treatmentNotes" placeholder="Nurse / Matron Treatment Notes" className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2" />
              <select name="status" className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2">
                <option value="IN_SICKBAY">Admitted to School Sickbay</option>
                <option value="REFERRED_HOSPITAL">Referred to External Hospital</option>
              </select>
              <button type="submit" className="w-full bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold py-2 rounded-lg cursor-pointer">
                Log Sickbay &amp; Update Roll Call
              </button>
            </form>

            <div className="space-y-2 pt-2">
              {data.visits.map((v) => {
                const st = studentMap.get(v.studentId);
                return (
                  <div key={v.id} className="bg-slate-950 border border-slate-800 rounded-lg p-3 text-xs space-y-1">
                    <div className="flex justify-between font-semibold">
                      <span className="text-white">{st?.firstName} {st?.lastName} ({st?.admissionNumber})</span>
                      <span className={v.status === "DISCHARGED" ? "text-emerald-400" : "text-cyan-400"}>{v.status}</span>
                    </div>
                    <div className="text-slate-400">{v.complaint}{v.treatmentNotes ? ` — ${v.treatmentNotes}` : ""}</div>
                    {v.status !== "DISCHARGED" && (
                      <form action={dischargeSickbayAction.bind(null, slug, school.id, v.id)} className="pt-1">
                        <button type="submit" className="text-[11px] bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 px-2.5 py-1 rounded cursor-pointer">
                          ✓ Discharge Back to Class
                        </button>
                      </form>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
