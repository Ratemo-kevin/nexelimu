import { notFound, redirect } from "next/navigation";
import { headers } from "next/headers";
import { withSuperAdminContext, schools, eq } from "@nexelimu/db";
import { getSession } from "@/lib/auth";
import { logoutUserAction } from "@/app/auth/actions";
import { TenantShell } from "./TenantShell";

export default async function SchoolTenantLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const session = await getSession();
  if (!session || session.schoolSlug !== slug) redirect("/login");

  const [school] = await withSuperAdminContext((tx) =>
    tx.select().from(schools).where(eq(schools.slug, slug))
  );
  if (!school) notFound();

  const daysLeft = school.subscriptionExpiresAt
    ? Math.max(0, Math.ceil((new Date(school.subscriptionExpiresAt).getTime() - Date.now()) / 86400000))
    : 0;

  if (school.status === "SUSPENDED" || daysLeft === 0) {
    return (
      <main className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-slate-900 border border-rose-500/40 rounded-2xl p-8 text-center space-y-3">
          <span className="text-xs font-bold uppercase text-rose-400">Workspace Access Paused</span>
          <h1 className="text-2xl font-bold">{school.name}</h1>
          <p className="text-xs text-slate-400">Please contact Nexelimu Platform Administration to renew your termly SaaS subscription.</p>
        </div>
      </main>
    );
  }

  const hdrs = await headers();
  const currentPath = hdrs.get("x-invoke-path") || hdrs.get("next-url") || "";
  if (session.role === "STUDENT" && currentPath && !currentPath.includes("/portal")) {
    redirect(`/s/${slug}/portal`);
  }

  const navItems =
    session.role === "STUDENT"
      ? [{ href: `/s/${slug}/portal`, label: "Report Forms & Circulars" }]
      : [
          { href: `/s/${slug}`, label: "Registry & ICT Approvals" },
          { href: `/s/${slug}/academics`, label: "Exam Analysis & Reports" },
          { href: `/s/${slug}/class-lists`, label: "Class Lists" },
          { href: `/s/${slug}/attendance`, label: "Attendance" },
          { href: `/s/${slug}/boarding`, label: "Boarding & Exeat" },
          { href: `/s/${slug}/communications`, label: "Circulars, Assignments & SMS" },
          ...(session.role === "MAIN_ADMIN" ? [{ href: `/s/${slug}/finance`, label: "SaaS Subscription & Receipts" }] : []),
          { href: `/s/${slug}/ai-suite`, label: "AI Remarks & OCR" },
        ];

  return (
    <TenantShell
      slug={slug}
      schoolName={school.name}
      userName={session.fullName}
      role={session.role}
      daysLeft={daysLeft}
      navItems={navItems}
      logoutAction={logoutUserAction}
    >
      {children}
    </TenantShell>
  );
}
