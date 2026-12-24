import { notFound, redirect } from "next/navigation";
import { withSuperAdminContext, withTenantContext, schools, streams, students, eq, desc } from "@nexelimu/db";
import { getSession } from "@/lib/auth";
import { updateStudentRecordAction, deleteStudentRecordAction } from "../actions";

export const dynamic = "force-dynamic";

export default async function ClassListsPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const session = await getSession();
  if (!session || session.schoolSlug !== slug) redirect("/login");
  if (session.role === "STUDENT") redirect(`/s/${slug}/portal`);

  const [school] = await withSuperAdminContext((tx) => tx.select().from(schools).where(eq(schools.slug, slug)));
  if (!school) notFound();

  const { schoolStreams, schoolStudents } = await withTenantContext(school.id, async (tx) => ({
    schoolStreams: await tx.select().from(streams).where(eq(streams.schoolId, school.id)).orderBy(streams.gradeLevel, streams.streamName),
    schoolStudents: await tx.select().from(students).where(eq(students.schoolId, school.id)).orderBy(desc(students.createdAt)),
  }));

  return (
    <main className="p-6 md:p-10 max-w-6xl mx-auto space-y-6">
      <header className="border-b border-slate-800 pb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">Editable &amp; Printable Class Roster</span>
          <h1 className="text-2xl font-bold mt-1">{school.name} — Class Lists ({schoolStudents.length} Learners)</h1>
          <p className="text-xs text-slate-400 mt-1">Fix misspelled learner names, admission numbers, or KEMIS ULIs inline, or remove duplicate entries.</p>
        </div>
      </header>

      <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-950 text-slate-400 border-b border-slate-800">
            <tr>
              <th className="p-3.5">Admission No.</th>
              <th className="p-3.5">First Name</th>
              <th className="p-3.5">Last Name</th>
              <th className="p-3.5">KEMIS ULI</th>
              <th className="p-3.5 print:hidden">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {schoolStudents.length === 0 ? (
              <tr><td colSpan={5} className="p-6 text-center text-slate-400">No learners enrolled in {school.name} yet.</td></tr>
            ) : schoolStudents.map((st) => (
              <tr key={st.id} className="hover:bg-slate-800/30">
                <td colSpan={4} className="p-2">
                  <form action={updateStudentRecordAction.bind(null, slug, school.id)} className="grid grid-cols-1 sm:grid-cols-4 gap-2 items-center">
                    <input type="hidden" name="studentId" value={st.id} />
                    <input name="admissionNumber" defaultValue={st.admissionNumber} className="bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 font-mono text-emerald-400" />
                    <input name="firstName" defaultValue={st.firstName} className="bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-white" />
                    <input name="lastName" defaultValue={st.lastName} className="bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-white" />
                    <div className="flex items-center gap-2">
                      <input name="kemisUli" defaultValue={st.kemisUli || ""} placeholder="KEMIS ULI" className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 font-mono" />
                      <button type="submit" className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold px-3 py-1.5 rounded-lg shrink-0 cursor-pointer print:hidden">Save</button>
                    </div>
                  </form>
                </td>
                <td className="p-2 print:hidden">
                  <form action={deleteStudentRecordAction.bind(null, slug, school.id, st.id)}>
                    <button type="submit" className="bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/40 text-rose-300 font-semibold px-3 py-1.5 rounded-lg cursor-pointer">Delete</button>
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </main>
  );
}
