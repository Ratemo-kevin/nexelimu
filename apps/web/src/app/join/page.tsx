import Link from "next/link";
import { joinWithSchoolCodeAction } from "../auth/actions";

export default function JoinWithSchoolCodePage() {
  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-6">
      <div className="max-w-lg w-full bg-slate-900 border border-slate-800 rounded-2xl p-8 space-y-5">
        <div>
          <Link href="/" className="text-xs text-slate-400 hover:text-white">← Back to Home</Link>
          <h1 className="text-2xl font-bold mt-1">Teacher &amp; Student Registration</h1>
        </div>
        <form action={joinWithSchoolCodeAction} className="space-y-3 text-sm">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input name="schoolCode" required placeholder="Enter School Code *" className="bg-slate-950 border border-slate-800 rounded-lg px-3.5 py-2.5 font-mono" />
            <select name="role" className="bg-slate-950 border border-slate-800 rounded-lg px-3.5 py-2.5">
              <option value="STUDENT">Learner / Parent</option>
              <option value="TEACHER">Teacher / Staff</option>
            </select>
          </div>
          <input name="fullName" required placeholder="Full Name *" className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3.5 py-2.5" />
          <input name="admissionNumber" placeholder="Admission No. (Learners only)" className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3.5 py-2.5 font-mono" />
          <div className="grid grid-cols-2 gap-3">
            <input name="email" type="email" required placeholder="Email Address *" className="bg-slate-950 border border-slate-800 rounded-lg px-3.5 py-2.5" />
            <input name="phone" placeholder="Phone (+2547...)" className="bg-slate-950 border border-slate-800 rounded-lg px-3.5 py-2.5" />
          </div>
          <input name="password" type="password" required minLength={8} placeholder="Password (8+ chars, Upper, Lower, Number) *" className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3.5 py-2.5" />
          <button type="submit" className="w-full bg-indigo-500 hover:bg-indigo-400 text-white font-bold py-3 rounded-xl cursor-pointer">
            Submit for Approval →
          </button>
        </form>
        <p className="text-xs text-center text-slate-400">
          Already registered? <Link href="/login" className="text-emerald-400 hover:underline">Sign in</Link>
        </p>
      </div>
    </main>
  );
}
