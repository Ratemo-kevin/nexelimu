import Link from "next/link";
import { registerSchoolWithAdminAction } from "../auth/actions";

export default async function RegisterSchoolPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const sp = await searchParams;
  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-6">
      <div className="max-w-lg w-full bg-slate-900 border border-slate-800 rounded-2xl p-8 space-y-5">
        <div>
          <Link href="/" className="text-xs text-slate-400 hover:text-white">← Back to Home</Link>
          <h1 className="text-2xl font-bold mt-1">Register Your School</h1>
        </div>
        {sp.error && (
          <div className="bg-rose-500/15 border border-rose-500/40 text-rose-300 text-xs p-3 rounded-xl">
            ⚠ {sp.error}
          </div>
        )}
        <form action={registerSchoolWithAdminAction} className="space-y-3 text-sm">
          <input name="schoolName" required placeholder="Official School Name *" className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3.5 py-2.5" />
          <div className="grid grid-cols-2 gap-3">
            <input name="slug" required placeholder="School Code *" className="bg-slate-950 border border-slate-800 rounded-lg px-3.5 py-2.5" />
            <input name="county" required placeholder="County *" className="bg-slate-950 border border-slate-800 rounded-lg px-3.5 py-2.5" />
          </div>
          <input name="knecCentreCode" placeholder="KNEC Centre Code (Optional)" className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3.5 py-2.5" />
          <hr className="border-slate-800" />
          <input name="adminName" required placeholder="School ICT Admin / Principal Full Name *" className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3.5 py-2.5" />
          <div className="grid grid-cols-2 gap-3">
            <input name="email" type="email" required placeholder="Official Email *" className="bg-slate-950 border border-slate-800 rounded-lg px-3.5 py-2.5" />
            <input name="phone" placeholder="Phone (+2547...)" className="bg-slate-950 border border-slate-800 rounded-lg px-3.5 py-2.5" />
          </div>
          <input name="password" type="password" required minLength={8} placeholder="Password (8+ chars, Upper, Lower, Number) *" className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3.5 py-2.5" />
          <button type="submit" className="w-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold py-3 rounded-xl cursor-pointer">
            Submit for Approval →
          </button>
        </form>
      </div>
    </main>
  );
}
