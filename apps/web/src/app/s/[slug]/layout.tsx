import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { headers } from "next/headers";
import { withSuperAdminContext, schools, eq } from "@nexelimu/db";
import { getSession } from "@/lib/auth";
import { logoutUserAction } from "@/app/auth/actions";

export default async function SchoolTenantLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [school] = await withSuperAdminContext((tx) =>
    tx.select().from(schools).where(eq(schools.slug, slug))
  );
  if (!school) notFound();

  const isExpired =
    school.subscriptionExpiresAt && new Date(school.subscriptionExpiresAt).getTime() < Date.now();

  if (school.status === "SUSPENDED" || isExpired) {
    return (
      <main className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-slate-900 border border-rose-500/40 rounded-2xl p-8 text-center space-y-4">
          <span className="text-xs font-bold uppercase tracking-wider text-rose-400">
            Workspace Access Paused
          </span>
          <h1 className="text-2xl font-bold">{school.name}</h1>
          <p className="text-sm text-slate-400">
            {school.status === "SUSPENDED"
              ? "This school workspace has been suspended by the Platform Administrator."
              : "This school's termly license has expired."}
          </p>
        </div>
      </main>
    );
  }

  const session = await getSession();
  if (!session || session.schoolSlug !== slug) {
    redirect("/login");
  }
  const hdrs = await headers();
  const currentPath = hdrs.get("x-invoke-path") || hdrs.get("next-url") || "";

  // Enforce tenant & role isolation when a school session is active
  if (session && session.schoolSlug === slug && session.role === "STUDENT") {
    if (currentPath && !currentPath.includes("/portal")) {
      redirect(`/s/${slug}/portal`);
    }
  }

  const isStudent = session?.schoolSlug === slug && session.role === "STUDENT";
  const isTeacher = session?.schoolSlug === slug && session.role === "TEACHER";

  const staffNav = [
    { href: `/s/${slug}`, label: "Registry" },
    { href: `/s/${slug}/academics`, label: "Academics & Reports" },
    { href: `/s/${slug}/class-lists`, label: "Class Lists" },
    { href: `/s/${slug}/attendance`, label: "Attendance" },
    { href: `/s/${slug}/boarding`, label: "Boarding" },
    { href: `/s/${slug}/communications`, label: "Communications" },
    ...(!isTeacher ? [{ href: `/s/${slug}/finance`, label: "M-Pesa Finance" }] : []),
    { href: `/s/${slug}/ai-suite`, label: "AI & OCR" },
  ];

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <nav className="bg-slate-900/90 border-b border-slate-800 px-6 py-2.5 print:hidden sticky top-0 z-30 backdrop-blur">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs">
            <Link href="/" className="font-extrabold text-emerald-400 tracking-wider uppercase">
              NEXELIMU
            </Link>
            <span className="text-slate-600">/</span>
            <span className="font-semibold text-white">{school.name}</span>
            {session && (
              <span className="text-[11px] bg-slate-800 text-slate-300 px-2 py-0.5 rounded-full">
                {session.fullName} ({session.role})
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {isStudent ? (
              <Link
                href={`/s/${slug}/portal`}
                className="text-xs px-3 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 font-semibold"
              >
                Learner &amp; Parent Portal
              </Link>
            ) : (
              staffNav.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="text-xs px-2.5 py-1 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-800 text-slate-300 hover:text-white transition"
                >
                  {item.label}
                </Link>
              ))
            )}
            {session && (
              <form action={logoutUserAction}>
                <button
                  type="submit"
                  className="text-xs px-2.5 py-1 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-300 cursor-pointer ml-1"
                >
                  Sign Out
                </button>
              </form>
            )}
          </div>
        </div>
      </nav>
      {children}
    </div>
  );
}
