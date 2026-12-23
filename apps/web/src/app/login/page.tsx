import Link from "next/link";
import { loginUserAction } from "../auth/actions";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ submitted?: string; reset?: string }>;
}) {
  const sp = await searchParams;
  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-slate-900 border border-slate-800 rounded-2xl p-8 space-y-5">
        <div>
          <Link href="/" className="text-xs text-slate-400 hover:text-white">← Back to Home</Link>
          <h1 className="text-2xl font-bold mt-1">Sign In to Nexelimu</h1>
          <p className="text-xs text-slate-400 mt-1">Protected School Portal Access</p>
        </div>

        {sp.submitted === "school" && (
          <div className="bg-amber-500/15 border border-amber-500/40 text-amber-300 text-xs p-3 rounded-xl">
            ✓ Your school application has been submitted for approval. You will receive an email once verified.
          </div>
        )}
        {sp.submitted === "member" && (
          <div className="bg-indigo-500/15 border border-indigo-500/40 text-indigo-300 text-xs p-3 rounded-xl">
            ✓ Registration submitted! Your school&apos;s ICT &amp; Admin office will verify and approve your account shortly.
          </div>
        )}
        {sp.reset === "success" && (
          <div className="bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-xs p-3 rounded-xl">
            ✓ Password updated successfully! Sign in with your new password.
          </div>
        )}

        <form action={loginUserAction} className="space-y-3 text-sm">
          <input name="email" type="email" required placeholder="Registered Email Address" className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3.5 py-2.5" />
          <input name="password" type="password" required placeholder="Password" className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3.5 py-2.5" />
          <button type="submit" className="w-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold py-3 rounded-xl cursor-pointer">
            Sign In →
          </button>
        </form>

        <div className="flex justify-between text-xs text-slate-400 pt-2 border-t border-slate-800">
          <Link href="/forgot-password" className="text-amber-400 hover:underline">Forgot Password?</Link>
          <Link href="/join" className="text-indigo-400 hover:underline">Teacher / Student Register →</Link>
        </div>
      </div>
    </main>
  );
}
