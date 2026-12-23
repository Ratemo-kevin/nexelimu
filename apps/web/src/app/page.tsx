import Link from "next/link";

export default function HomePage() {
  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 flex flex-col justify-between">
      <header className="border-b border-slate-800/80 bg-slate-950/80 backdrop-blur px-6 py-4">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-500 text-slate-950 font-black flex items-center justify-center text-sm">
              NX
            </div>
            <span className="font-extrabold tracking-tight text-lg">Nexelimu</span>
          </div>
          <div className="flex items-center gap-3 text-xs font-semibold">
            <Link href="/login" className="text-slate-300 hover:text-white px-3 py-2">
              Sign In
            </Link>
            <Link href="/join" className="bg-indigo-500 hover:bg-indigo-400 text-white px-3.5 py-2 rounded-lg">
              Teacher / Student Portal
            </Link>
            <Link href="/register-school" className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 px-3.5 py-2 rounded-lg">
              Register School
            </Link>
          </div>
        </div>
      </header>

      <section className="max-w-6xl mx-auto px-6 py-14 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
        <div className="lg:col-span-6 space-y-6">
          <span className="inline-block text-xs font-bold uppercase tracking-widest text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 px-3 py-1 rounded-full">
            Kenya&apos;s Unified CBC &amp; Senior School Operating System
          </span>
          <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight leading-tight">
            Empowering Learners, Teachers &amp; Schools Across Kenya.
          </h1>
          <p className="text-slate-300 text-base leading-relaxed">
            From KEMIS-verified admissions and CBC/8-4-4 analytics to 30-second roll calls, boarding safety, and instant M-Pesa fee clearance—protected by bank-grade tenant isolation.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Link href="/join" className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm px-6 py-3.5 rounded-xl">
              Teacher &amp; Student Self-Registration →
            </Link>
            <Link href="/register-school" className="bg-slate-900 hover:bg-slate-800 border border-slate-700 text-white font-semibold text-sm px-6 py-3.5 rounded-xl">
              Onboard Your School
            </Link>
          </div>
          <div className="grid grid-cols-3 gap-4 pt-4 border-t border-slate-800/80 text-xs">
            <div><strong className="text-emerald-400 block text-sm">AES-256 &amp; RLS</strong>Isolated School Data</div>
            <div><strong className="text-indigo-400 block text-sm">CBC &amp; 8-4-4</strong>QR-Verified Transcripts</div>
            <div><strong className="text-amber-400 block text-sm">ICT Verified</strong>Role-Gated Access</div>
          </div>
        </div>

        <div className="lg:col-span-6">
          <div className="relative rounded-3xl overflow-hidden border border-emerald-500/30 shadow-[0_25px_70px_-15px_rgba(16,185,129,0.25)] bg-slate-900">
            <img
              src="/hero-campus.svg"
              alt="Kenyan secondary school learners on Nexelimu"
              className="w-full h-[420px] object-cover object-top"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/35 to-transparent" />
            <div className="absolute top-4 left-4 bg-slate-950/85 backdrop-blur-md border border-emerald-500/40 rounded-2xl px-3.5 py-2.5 shadow-lg">
              <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-400">✓ KEMIS &amp; KNEC Synced</div>
              <div className="text-xs font-semibold text-white">10-Digit Entry &amp; ULI Validated</div>
            </div>
            <div className="absolute top-4 right-4 bg-slate-950/85 backdrop-blur-md border border-indigo-500/40 rounded-2xl px-3.5 py-2.5 shadow-lg text-right">
              <div className="text-[10px] font-bold uppercase tracking-wider text-indigo-400">M-Pesa Express</div>
              <div className="text-xs font-semibold text-white">Instant Fee Clearance</div>
            </div>
            <div className="absolute bottom-0 inset-x-0 p-6 space-y-1.5">
              <div className="text-xs font-bold uppercase tracking-wider text-emerald-400">Built for Kenyan Schools</div>
              <div className="text-sm font-semibold text-white leading-snug">
                Supporting ECDE, Primary, Junior School &amp; Senior School Pathways (STEM, Social Sciences, Arts &amp; Sports)
              </div>
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t border-slate-900 py-5 px-6 text-center text-xs text-slate-500">
        © 2026 Nexelimu Education Technologies • Protected by End-to-End Encryption &amp; Kenya Data Protection Act Compliance
      </footer>
    </main>
  );
}
