import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  withSuperAdminContext,
  withTenantContext,
  schools,
  streams,
  students,
  studentGuardians,
  attendanceSessions,
  attendanceRecords,
  eq,
  and,
} from "@nexelimu/db";
import { RollCallBoard } from "./RollCallBoard";

export const dynamic = "force-dynamic";

export default async function AttendancePage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ streamId?: string; date?: string; session?: string }>;
}) {
  const { slug } = await params;
  const session = await getSession();
  if (!session || session.schoolSlug !== slug) redirect("/login");
  if (session.role === "STUDENT") redirect(`/s/${slug}/portal`);
  const sp = await searchParams;
  const today = new Date().toISOString().slice(0, 10);
  const activeDate = sp.date || today;
  const activeSession = (sp.session || "MORNING") as "MORNING" | "AFTERNOON" | "EVENING_PREP";

  const [school] = await withSuperAdminContext((tx) => tx.select().from(schools).where(eq(schools.slug, slug)));
  if (!school) notFound();

  const data = await withTenantContext(school.id, async (tx) => {
    const schoolStreams = await tx.select().from(streams).orderBy(streams.gradeLevel, streams.streamName);
    const activeStreamId = sp.streamId || schoolStreams[0]?.id || "";
    const streamStudents = activeStreamId
      ? await tx.select().from(students).where(and(eq(students.streamId, activeStreamId), eq(students.isActive, true))).orderBy(students.admissionNumber)
      : [];
    const guardians = await tx.select().from(studentGuardians).where(eq(studentGuardians.schoolId, school.id));
    const guardianMap = new Map(guardians.map((g) => [g.studentId, g]));

    const [sessionRow] = activeStreamId
      ? await tx
          .select()
          .from(attendanceSessions)
          .where(
            and(
              eq(attendanceSessions.streamId, activeStreamId),
              eq(attendanceSessions.attendanceDate, activeDate),
              eq(attendanceSessions.sessionType, activeSession)
            )
          )
      : [];

    const existingRecords = sessionRow
      ? await tx.select().from(attendanceRecords).where(eq(attendanceRecords.sessionId, sessionRow.id))
      : [];

    return {
      schoolStreams,
      activeStreamId,
      enrichedStudents: streamStudents.map((s) => ({
        ...s,
        guardianName: guardianMap.get(s.id)?.fullName || null,
        guardianPhone: guardianMap.get(s.id)?.phoneNumber || null,
      })),
      existingRecords,
      lastSyncedAt: sessionRow?.updatedAt || null,
    };
  });

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 p-6 md:p-10">
      <div className="max-w-6xl mx-auto space-y-6">
        <header className="border-b border-slate-800 pb-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <Link href={`/s/${slug}`} className="text-xs text-slate-400 hover:text-white">
              ← Back to {school.name} Registry
            </Link>
            <h1 className="text-3xl font-bold mt-1">30-Second Roll Call &amp; Absentee Engine</h1>
            <p className="text-slate-400 text-sm">Offline-Sync Ready Attendance Foundation • Instant Guardian Absentee Report</p>
          </div>
          {data.lastSyncedAt && (
            <span className="text-xs bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 px-3 py-1.5 rounded-full">
              ✓ Recorded {new Date(data.lastSyncedAt).toLocaleTimeString("en-KE")}
            </span>
          )}
        </header>

        <form method="GET" className="grid grid-cols-1 md:grid-cols-4 gap-3 bg-slate-900/70 border border-slate-800 rounded-2xl p-4">
          <select name="streamId" defaultValue={data.activeStreamId} className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm">
            {data.schoolStreams.map((st) => (
              <option key={st.id} value={st.id}>{st.gradeLevel} {st.streamName}</option>
            ))}
          </select>
          <input type="date" name="date" defaultValue={activeDate} className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm" />
          <select name="session" defaultValue={activeSession} className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm">
            <option value="MORNING">Morning Roll Call</option>
            <option value="AFTERNOON">Afternoon Roll Call</option>
            <option value="EVENING_PREP">Evening Prep (Boarding)</option>
          </select>
          <button type="submit" className="bg-indigo-500 hover:bg-indigo-400 text-white font-semibold text-sm py-2 rounded-lg cursor-pointer">
            Load Stream Register
          </button>
        </form>

        <section className="bg-slate-900 border border-slate-800 rounded-2xl p-6">
          <RollCallBoard
            key={`${data.activeStreamId}_${activeDate}_${activeSession}`}
            slug={slug}
            schoolId={school.id}
            streamId={data.activeStreamId}
            attendanceDate={activeDate}
            sessionType={activeSession}
            students={data.enrichedStudents}
            existingRecords={data.existingRecords}
          />
        </section>
      </div>
    </main>
  );
}
