import { notFound, redirect } from "next/navigation";
import { withSuperAdminContext, schools, saasInvoices, eq, desc } from "@nexelimu/db";
import { getSession } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function SchoolSubscriptionBillingPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const session = await getSession();
  if (!session || session.schoolSlug !== slug) redirect("/login");
  if (session.role === "STUDENT") redirect(`/s/${slug}/portal`);
  if (session.role !== "MAIN_ADMIN") redirect(`/s/${slug}`);

  const [school] = await withSuperAdminContext((tx) =>
    tx.select().from(schools).where(eq(schools.slug, slug))
  );
  if (!school) notFound();

  const invoices = await withSuperAdminContext((tx) =>
    tx.select().from(saasInvoices).where(eq(saasInvoices.schoolId, school.id)).orderBy(desc(saasInvoices.createdAt))
  );

  const daysLeft = school.subscriptionExpiresAt
    ? Math.max(0, Math.ceil((new Date(school.subscriptionExpiresAt).getTime() - Date.now()) / 86400000))
    : 0;

  return (
    <main className="p-6 md:p-10 max-w-5xl mx-auto space-y-6">
      <header className="border-b border-slate-800 pb-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">SaaS License &amp; Billing Receipts</span>
          <h1 className="text-2xl font-bold mt-1">{school.name} — Subscription &amp; SMS Quota</h1>
          <p className="text-xs text-slate-400 mt-1">
            Nexelimu does not handle student school fees or school bank accounts. Only your termly software subscription is billed here.
          </p>
        </div>
        <div className={`px-4 py-2.5 rounded-xl border text-right ${daysLeft > 10 ? "bg-emerald-500/10 border-emerald-500/40 text-emerald-300" : "bg-amber-500/15 border-amber-500/40 text-amber-300"}`}>
          <div className="text-[11px] uppercase font-bold">License Remaining</div>
          <div className="text-xl font-extrabold">{daysLeft} Days</div>
        </div>
      </header>

      <section className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-3">
        <h2 className="text-base font-bold text-white">Billing Receipts &amp; Forward-Payment Plans</h2>
        <p className="text-xs text-slate-400">
          Your active subscription unlocks unlimited report forms, class lists, exam analysis, assignments, and school SMS broadcasts for the term.
        </p>
        {invoices.length === 0 ? (
          <div className="bg-slate-950 border border-slate-800 rounded-xl p-5 text-xs text-slate-400">
            No SaaS subscription invoices issued yet. When the Nexelimu Platform Owner sends a subscription bill or forward-payment receipt, it appears here automatically.
          </div>
        ) : (
          <div className="space-y-2 text-xs">
            {invoices.map((inv) => (
              <div key={inv.id} className="flex flex-wrap items-center justify-between gap-3 bg-slate-950 border border-slate-800 rounded-xl p-4">
                <div>
                  <strong className="text-white">KES {inv.amountKes.toLocaleString()}</strong> • {inv.activeLearnersCount} learners • {inv.termLabel}
                  <span className="block text-slate-400 mt-0.5">Ref: {inv.mpesaReceiptNo || inv.checkoutRequestId || "Forward Payment Plan"}</span>
                </div>
                <span className={`px-3 py-1 rounded-full font-bold ${inv.status === "PAID" ? "bg-emerald-500/20 text-emerald-300" : "bg-amber-500/20 text-amber-300"}`}>
                  {inv.status}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
