import { notFound, redirect } from "next/navigation";
import { withSuperAdminContext, withTenantContext, schools, schoolCirculars, messageLogs, eq, desc } from "@nexelimu/db";
import { getSession } from "@/lib/auth";
import { publishTargetedCircularAction, sendSchoolBroadcastAction } from "./actions";

export const dynamic = "force-dynamic";

export default async function CommunicationsHubPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const session = await getSession();
  if (!session || session.schoolSlug !== slug) redirect("/login");
  if (session.role === "STUDENT") redirect(`/s/${slug}/portal`);

  const [school] = await withSuperAdminContext((tx) => tx.select().from(schools).where(eq(schools.slug, slug)));
  if (!school) notFound();

  const { circulars, smsLogs } = await withTenantContext(school.id, async (tx) => ({
    circulars: await tx.select().from(schoolCirculars).where(eq(schoolCirculars.schoolId, school.id)).orderBy(desc(schoolCirculars.createdAt)).limit(20),
    smsLogs: await tx.select().from(messageLogs).where(eq(messageLogs.schoolId, school.id)).orderBy(desc(messageLogs.createdAt)).limit(25),
  }));

  return (
    <main className="p-6 md:p-10 max-w-6xl mx-auto space-y-6">
      <header className="border-b border-slate-800 pb-4">
        <span className="text-xs font-bold uppercase tracking-wider text-indigo-400">Targeted Publishing &amp; SMS Gateway</span>
        <h1 className="text-2xl font-bold mt-1">Newsletters, Assignments, Announcements &amp; SMS Logs</h1>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4">
          <h2 className="text-base font-bold text-white">1. Upload Newsletter / Assignment / Announcement</h2>
          <form action={publishTargetedCircularAction.bind(null, slug, school.id)} className="space-y-3 text-xs">
            <input name="title" required placeholder="Title (e.g., Form 3 Holiday Assignment / Term 2 Circular) *" className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2.5" />
            <select name="category" className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2.5">
              <option value="NEWSLETTER">School Newsletter</option>
              <option value="ASSIGNMENT">Holiday / Class Assignment</option>
              <option value="ANNOUNCEMENT">Official Announcement</option>
              <option value="EXAM_TIMETABLE">Exam Timetable</option>
            </select>
            <div className="bg-slate-950 border border-slate-800 rounded-xl p-3 space-y-2">
              <span className="text-[11px] font-bold text-slate-400 block">Who Can View &amp; Download? (Tick 1 or All)</span>
              <div className="flex flex-wrap gap-4">
                <label className="flex items-center gap-1.5 cursor-pointer"><input type="checkbox" name="audience" value="PARENTS" defaultChecked /> Parents / Guardians</label>
                <label className="flex items-center gap-1.5 cursor-pointer"><input type="checkbox" name="audience" value="LEARNERS" defaultChecked /> Learners</label>
                <label className="flex items-center gap-1.5 cursor-pointer"><input type="checkbox" name="audience" value="TEACHERS" defaultChecked /> Teachers</label>
              </div>
            </div>
            <input name="file" type="file" required accept=".pdf,.png,.jpg,.jpeg,.doc,.docx" className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2" />
            <button type="submit" className="w-full bg-indigo-500 hover:bg-indigo-400 text-white font-bold py-2.5 rounded-xl cursor-pointer">Publish &amp; Enable Download →</button>
          </form>
        </section>

        <section className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4">
          <h2 className="text-base font-bold text-white">2. Send School SMS / WhatsApp (Subscription Included)</h2>
          <form action={sendSchoolBroadcastAction.bind(null, slug, school.id)} className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-2">
              <select name="channel" className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-2.5"><option value="SMS">Kenyan Bulk SMS</option><option value="WHATSAPP">WhatsApp Cloud</option></select>
              <input name="customPhone" placeholder="Single Phone (+2547...) or Blank = All Guardians" className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-2.5" />
            </div>
            <textarea name="message" required rows={3} placeholder="Type official school message..." className="w-full bg-slate-950 border border-slate-800 rounded-lg p-3" />
            <button type="submit" className="w-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold py-2.5 rounded-xl cursor-pointer">Dispatch School SMS →</button>
          </form>

          <div className="pt-3 border-t border-slate-800 space-y-2">
            <h3 className="text-xs font-bold uppercase text-slate-400">Sent SMS &amp; WhatsApp History ({smsLogs.length})</h3>
            <div className="max-h-44 overflow-y-auto space-y-1.5 text-xs">
              {smsLogs.map((m) => (
                <div key={m.id} className="bg-slate-950 border border-slate-800 rounded-lg p-2.5 flex justify-between gap-2">
                  <div><strong className="text-emerald-400">[{m.channel}] {m.recipientPhone}</strong>: <span className="text-slate-300">{m.body}</span></div>
                  <span className="text-[10px] text-slate-500 shrink-0">{m.status}</span>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>

      <section className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-2 text-xs">
        <h2 className="text-base font-bold text-white mb-2">Published Files &amp; Downloadable Circulars</h2>
        {circulars.map((c) => (
          <div key={c.id} className="flex items-center justify-between bg-slate-950 border border-slate-800 rounded-xl p-3">
            <div><span className="text-indigo-400 font-bold mr-2">[{c.category}]</span><strong className="text-white">{c.title}</strong> <span className="text-[10px] text-emerald-400 ml-1">({c.targetAudience})</span></div>
            <a href={c.fileUrl} download={c.fileName} target="_blank" rel="noreferrer" className="bg-emerald-500/20 text-emerald-300 px-3 py-1 rounded-lg font-bold">↓ Download</a>
          </div>
        ))}
      </section>
    </main>
  );
}
