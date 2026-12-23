import Link from "next/link";
import { requestPasswordResetAction, completePasswordResetAction } from "../auth/actions";

export default async function ForgotPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ step?: string; email?: string; sandboxCode?: string }>;
}) {
  const sp = await searchParams;
  const isVerifyStep = sp.step === "verify" && sp.email;

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-slate-900 border border-slate-800 rounded-2xl p-8 space-y-5">
        <div>
          <Link href="/login" className="text-xs text-slate-400 hover:text-white">← Back to Sign In</Link>
          <h1 className="text-2xl font-bold mt-1">{isVerifyStep ? "Enter 6-Digit Email Code" : "Reset Forgotten Password"}</h1>
          <p className="text-xs text-slate-400 mt-1">
            {isVerifyStep
              ? `We sent a 6-digit security code to ${sp.email}. Enter it below with your new password.`
              : "Teachers, Students & Admins: enter your email to receive a 6-digit verification code."}
          </p>
        </div>

        {sp.sandboxCode && (
          <div className="bg-amber-500/15 border border-amber-500/40 text-amber-300 text-xs p-3 rounded-xl">
            Sandbox Email Preview Code: <strong className="font-mono text-sm">{sp.sandboxCode}</strong>
          </div>
        )}

        {isVerifyStep ? (
          <div className="space-y-3">
            <form action={completePasswordResetAction} className="space-y-3 text-sm">
              <input type="hidden" name="email" value={sp.email} />
              <input name="code" required maxLength={6} placeholder="6-Digit Security Code" className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3.5 py-2.5 font-mono tracking-widest text-center text-lg" />
              <input name="newPassword" type="password" required minLength={8} placeholder="New Strong Password (8+ chars, Upper, Lower, Number)" className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3.5 py-2.5" />
              <button type="submit" className="w-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold py-3 rounded-xl cursor-pointer">
                Verify Code &amp; Update Password →
              </button>
            </form>
            <form action={requestPasswordResetAction}>
              <input type="hidden" name="email" value={sp.email} />
              <button type="submit" className="w-full text-xs text-amber-400 hover:underline py-1 cursor-pointer">
                Didn&apos;t receive the email? Resend 6-Digit Code
              </button>
            </form>
          </div>
        ) : (
          <form action={requestPasswordResetAction} className="space-y-3 text-sm">
            <input name="email" type="email" required placeholder="Your Registered Email" className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3.5 py-2.5" />
            <button type="submit" className="w-full bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold py-3 rounded-xl cursor-pointer">
              Send 6-Digit Verification Code
            </button>
          </form>
        )}
      </div>
    </main>
  );
}
