import Link from "next/link";
import { requestOwnerResetAction, completeOwnerResetAction } from "../actions";

export default async function OwnerForgotPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ step?: string; email?: string; sandboxCode?: string }>;
}) {
  const sp = await searchParams;
  const isVerify = sp.step === "verify" && sp.email;

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-slate-900 border border-amber-500/30 rounded-2xl p-8 space-y-5">
        <div>
          <Link href="/platform-owner/login" className="text-xs text-slate-400 hover:text-white">← Back to Owner Login</Link>
          <h1 className="text-2xl font-bold mt-1">{isVerify ? "Verify 6-Digit Owner Code" : "Recover Owner Password"}</h1>
          <p className="text-xs text-slate-400 mt-1">
            {isVerify ? `Enter the 6-digit code sent to ${sp.email}.` : "Enter your registered Platform Owner email."}
          </p>
        </div>

        {sp.sandboxCode && (
          <div className="bg-amber-500/15 border border-amber-500/40 text-amber-300 text-xs p-3 rounded-xl">
            Sandbox Recovery Code: <strong className="font-mono text-sm">{sp.sandboxCode}</strong>
          </div>
        )}

        {isVerify ? (
          <div className="space-y-3">
            <form action={completeOwnerResetAction} className="space-y-3 text-sm">
              <input type="hidden" name="email" value={sp.email} />
              <input name="code" required maxLength={6} placeholder="6-Digit Code" className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3.5 py-2.5 font-mono text-center tracking-widest text-lg" />
              <input name="newPassword" type="password" required minLength={8} placeholder="New Strong Password (8+ chars, Upper, Lower, Number)" className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3.5 py-2.5" />
              <button type="submit" className="w-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold py-3 rounded-xl cursor-pointer">
                Reset Owner Password →
              </button>
            </form>
            <form action={requestOwnerResetAction}>
              <input type="hidden" name="email" value={sp.email} />
              <button type="submit" className="w-full text-xs text-amber-400 hover:underline cursor-pointer">
                Resend 6-Digit Code
              </button>
            </form>
          </div>
        ) : (
          <form action={requestOwnerResetAction} className="space-y-3 text-sm">
            <input name="email" type="email" required placeholder="Owner Email Address" className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3.5 py-2.5" />
            <button type="submit" className="w-full bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold py-3 rounded-xl cursor-pointer">
              Send 6-Digit Recovery Code
            </button>
          </form>
        )}
      </div>
    </main>
  );
}
