import Link from "next/link";
import { loginPlatformOwnerAction } from "../actions";

export const dynamic = "force-dynamic";

export default async function OwnerLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ reset?: string; setup?: string }>;
}) {
  const sp = await searchParams;
  const showSetup = sp.setup === "1";

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-slate-900 border border-slate-800 rounded-2xl p-8 space-y-5">
        <div>
          <h1 className="text-2xl font-bold">Platform Sign In</h1>
        </div>

        {sp.reset === "1" && (
          <div className="bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-xs p-3 rounded-xl">
            ✓ Credentials updated.
          </div>
        )}

        <form action={loginPlatformOwnerAction} className="space-y-3 text-sm">
          <input name="email" type="email" required placeholder="Email Address *" className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3.5 py-2.5" />
          <input name="password" type="password" required minLength={8} placeholder="Password *" className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3.5 py-2.5" />
          {showSetup && (
            <input name="setupKey" type="password" required placeholder="Master Setup Key *" className="w-full bg-slate-950 border border-amber-500/40 rounded-lg px-3.5 py-2.5 font-mono" />
          )}
          <button type="submit" className="w-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold py-3 rounded-xl cursor-pointer">
            Sign In →
          </button>
        </form>

        <div className="flex justify-between text-xs text-slate-400 pt-2 border-t border-slate-800">
          <Link href="/platform-owner/forgot-password" className="text-amber-400 hover:underline">
            Forgot Password?
          </Link>
          <Link href="/" className="hover:text-white">Exit</Link>
        </div>
      </div>
    </main>
  );
}
