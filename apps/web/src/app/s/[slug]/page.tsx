import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { approveSchoolMemberAction } from "@/app/auth/actions";
import { appUsers, and } from "@nexelimu/db";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  withSuperAdminContext,
  withTenantContext,
  schools,
  streams,
  students,
  eq,
  desc,
} from "@nexelimu/db";
import { createStreamAction } from "./actions";
import { AdmissionForm } from "./AdmissionForm";
import { StreamListEditor, StudentTableEditor } from "./RegistryEditors";

export const dynamic = "force-dynamic";

export default async function SchoolWorkspacePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const session = await getSession();
  if (!session || session.schoolSlug !== slug) redirect("/login");
  if (session.role === "STUDENT") redirect(`/s/${slug}/portal`);

  const { school, pendingMembers } = await withSuperAdminContext(async (tx) => {
    const [s] = await tx.select().from(schools).where(eq(schools.slug, slug));
    const pm = s ? await tx.select().from(appUsers).where(and(eq(appUsers.schoolId, s.id), eq(appUsers.isApproved, false))) : [];
    return { school: s, pendingMembers: pm };
  });

  if (!school) notFound();

  const { schoolStreams, schoolStudents } = await withTenantContext(school.id, async (tx) => {
    const schoolStreams = await tx.select().from(streams).where(eq(streams.schoolId, school.id)).orderBy(streams.gradeLevel, streams.streamName);
    const schoolStudents = await tx.select().from(students).where(eq(students.schoolId, school.id)).orderBy(desc(students.createdAt));
    return { schoolStreams, schoolStudents };
  });

  const validCount = schoolStudents.filter((s) => s.kemisStatus === "VALID").length;
  const invalidCount = schoolStudents.filter((s) => s.kemisStatus === "INVALID").length;
  const pendingCount = schoolStudents.filter((s) => s.kemisStatus === "PENDING_ULI").length;

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 p-6 md:p-10">
      <div className="max-w-7xl mx-auto space-y-8">
        <header className="flex flex-col md:flex-row md:items-center justify-between border-b border-slate-800 pb-6 gap-4">
          <div>
            <div className="flex items-center gap-3 text-xs">
              <Link href="/super-admin" className="text-slate-400 hover:text-white">
                ← Platform Console
              </Link>
              <span className="text-emerald-400 font-semibold uppercase tracking-wider">
                RLS Tenant Isolated • {school.county} County
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-4 mt-1"><h1 className="text-3xl font-bold">{school.name}</h1><Link href={`/s/${slug}/academics`} className="text-xs bg-indigo-500 hover:bg-indigo-400 text-white font-semibold px-3.5 py-1.5 rounded-lg">Academics &amp; Report Forms →</Link><Link href={`/s/${slug}/class-lists`} className="text-xs bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold px-3.5 py-1.5 rounded-lg">Class Lists &amp; Exports →</Link><Link href={`/s/${slug}/attendance`} className="text-xs bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold px-3.5 py-1.5 rounded-lg">Roll Call &amp; Attendance →</Link><Link href={`/s/${slug}/boarding`} className="text-xs bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold px-3.5 py-1.5 rounded-lg">Boarding &amp; Exeat →</Link><Link href={`/s/${slug}/communications`} className="text-xs bg-rose-500 hover:bg-rose-400 text-white font-semibold px-3.5 py-1.5 rounded-lg">Communications &amp; Newsletters →</Link><Link href={`/s/${slug}/ai-suite`} className="text-xs bg-purple-500 hover:bg-purple-400 text-white font-semibold px-3.5 py-1.5 rounded-lg">AI &amp; OCR Suite →</Link></div>
            <p className="text-slate-400 text-sm mt-1">
              KNEC Code: <span className="text-slate-200">{school.knecCentreCode || "N/A"}</span> •{" "}
              {school.category} ({school.boardingStatus})
            </p>
          </div>
          <div className="grid grid-cols-3 gap-3 text-center">
            <div className="bg-slate-900 border border-slate-800 rounded-xl px-4 py-2.5">
              <div className="text-xs text-emerald-400">KEMIS Valid</div>
              <div className="text-xl font-bold">{validCount}</div>
            </div>
            <div className="bg-slate-900 border border-slate-800 rounded-xl px-4 py-2.5">
              <div className="text-xs text-amber-400">Pending ULI</div>
              <div className="text-xl font-bold">{pendingCount}</div>
            </div>
            <div className="bg-slate-900 border border-slate-800 rounded-xl px-4 py-2.5">
              <div className="text-xs text-rose-400">Invalid Records</div>
              <div className="text-xl font-bold">{invalidCount}</div>
            </div>
          </div>
        </header>
        {pendingMembers.length > 0 && (
          <section className="bg-amber-950/30 border border-amber-500/40 rounded-2xl p-5 space-y-3">
            <h2 className="text-sm font-bold text-amber-300">
              School ICT Admin &amp; Principal — Teacher / Student Approval Queue ({pendingMembers.length} Pending Teacher/Student Requests)
            </h2>
            <div className="space-y-2 text-xs">
              {pendingMembers.map((m) => (
                <div key={m.id} className="flex flex-wrap items-center justify-between gap-2 bg-slate-950 border border-slate-800 rounded-xl p-3">
                  <div>
                    <span className="font-bold text-indigo-400 mr-2">[{m.role}]</span>
                    <strong className="text-white">{m.fullName}</strong> • {m.email} {m.phone ? `(${m.phone})` : ""}
                  </div>
                  <form action={approveSchoolMemberAction.bind(null, slug, school.id, m.id)}>
                    <button type="submit" className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold px-3.5 py-1.5 rounded-lg cursor-pointer">
                      ✓ Approve Account
                    </button>
                  </form>
                </div>
              ))}
            </div>
          </section>
        )}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <section className="bg-slate-900/70 border border-slate-800 rounded-2xl p-6 space-y-4">
            <h2 className="text-lg font-semibold">1. Classes &amp; Streams</h2>
            <form action={createStreamAction.bind(null, slug, school.id)} className="space-y-3">
              <input name="gradeLevel" required placeholder="Grade / Form (e.g., Grade 10, Form 4)" className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3.5 py-2 text-sm" />
              <input name="streamName" required placeholder="Stream Name (e.g., North, East, Blue)" className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3.5 py-2 text-sm" />
              <select name="curriculum" defaultValue="CBC" className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3.5 py-2 text-sm">
                <option value="CBC">CBC (Competency-Based)</option>
                <option value="8_4_4">8-4-4 Curriculum</option>
              </select>
              <button type="submit" className="w-full bg-indigo-500 hover:bg-indigo-400 text-white font-semibold text-sm py-2 rounded-lg cursor-pointer">
                + Add Stream
              </button>
            </form>
            <StreamListEditor slug={slug} schoolId={school.id} streams={schoolStreams} />
          </section>

          <section className="lg:col-span-2 bg-slate-900/70 border border-slate-800 rounded-2xl p-6 space-y-4">
            <h2 className="text-lg font-semibold">2. Admit Learner (Auto Adm No. &amp; KEMIS Pre-Validator)</h2>
            <AdmissionForm slug={slug} schoolId={school.id} nextAdmissionSeq={school.nextAdmissionSeq} streams={schoolStreams} />
          </section>
        </div>

        <section className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4">
          <h2 className="text-lg font-semibold">Student Registry &amp; KEMIS Compliance Badges</h2>
          <StudentTableEditor slug={slug} schoolId={school.id} students={schoolStudents} streams={schoolStreams} />
        </section>
      </div>
    </main>
  );
}
