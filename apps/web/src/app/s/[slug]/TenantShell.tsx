"use client";

import Link from "next/link";
import { useState } from "react";
import { usePathname, useRouter } from "next/navigation";

export function TenantShell({
  slug,
  schoolName,
  userName,
  role,
  daysLeft,
  navItems,
  logoutAction,
  children,
}: {
  slug: string;
  schoolName: string;
  userName: string;
  role: string;
  daysLeft: number;
  navItems: Array<{ href: string; label: string }>;
  logoutAction: () => Promise<void>;
  children: React.ReactNode;
}) {
  const [dark, setDark] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [search, setSearch] = useState("");
  const pathname = usePathname();
  const router = useRouter();

  const filteredNav = navItems.filter((n) => n.label.toLowerCase().includes(search.toLowerCase()));

  return (
    <div data-theme={dark ? "dark" : "light"} className={dark ? "min-h-screen bg-slate-950 text-slate-100" : "min-h-screen bg-slate-100 text-slate-900"}>
      {/* Top Bar with Menu Toggle, Search & Light/Dark Theme */}
      <header className={`${dark ? "bg-slate-900/95 border-slate-800" : "bg-white border-slate-200"} border-b px-4 py-2.5 sticky top-0 z-40 print:hidden`}>
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button type="button" onClick={() => setMenuOpen(!menuOpen)} className={`px-2.5 py-1.5 rounded-lg border text-xs font-bold cursor-pointer ${dark ? "bg-slate-950 border-slate-800 text-emerald-400" : "bg-slate-100 border-slate-300 text-emerald-700"}`}>
              ☰ Menu
            </button>
            <Link href="/" className="font-extrabold text-emerald-500 tracking-wider uppercase text-xs">NEXELIMU</Link>
            <span className="text-xs font-semibold truncate max-w-[160px] sm:max-w-none">{schoolName}</span>
          </div>

          <div className="hidden md:flex items-center flex-1 max-w-xs">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && filteredNav[0]) router.push(filteredNav[0].href);
              }}
              placeholder="Search modules, class lists, reports..."
              className={`w-full text-xs rounded-lg px-3 py-1.5 border ${dark ? "bg-slate-950 border-slate-800 text-slate-100" : "bg-slate-100 border-slate-300 text-slate-900"}`}
            />
          </div>

          <div className="flex items-center gap-2">
            <button type="button" onClick={() => setDark(!dark)} className={`text-xs px-2.5 py-1.5 rounded-lg border font-semibold cursor-pointer ${dark ? "bg-slate-950 border-slate-800 text-slate-200" : "bg-slate-100 border-slate-300 text-slate-800"}`}>
              {dark ? "☀️ Light" : "🌙 Dark"}
            </button>
            <form action={logoutAction}>
              <button type="submit" className="text-xs px-2.5 py-1.5 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-400 font-semibold cursor-pointer">
                Sign Out
              </button>
            </form>
          </div>
        </div>
      </header>

      {/* Subscription Expiry Reminder Banner for School Admins */}
      {role === "MAIN_ADMIN" && daysLeft <= 14 && (
        <div className="bg-amber-500/15 border-b border-amber-500/40 px-4 py-2 text-xs text-amber-300 flex items-center justify-between max-w-7xl mx-auto print:hidden">
          <span>⚠ SaaS Subscription Notice: <strong>{daysLeft} days</strong> remaining on {schoolName}&apos;s termly license.</span>
          <Link href={`/s/${slug}/finance`} className="underline font-bold">View Billing Receipts →</Link>
        </div>
      )}

      <div className="max-w-7xl mx-auto flex">
        {/* Role-Scoped Sidebar Drawer */}
        <aside className={`${menuOpen ? "block" : "hidden"} lg:block w-60 shrink-0 border-r ${dark ? "border-slate-800 bg-slate-900/50" : "border-slate-200 bg-white"} min-h-[calc(100vh-52px)] p-4 space-y-2 print:hidden`}>
          <div className="pb-3 mb-2 border-b border-slate-800/60">
            <div className="text-[10px] uppercase font-bold text-emerald-500">{role}</div>
            <div className="text-xs font-bold truncate">{userName}</div>
          </div>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter menu..."
            className={`w-full text-xs rounded-lg px-2.5 py-1.5 border mb-2 ${dark ? "bg-slate-950 border-slate-800" : "bg-slate-100 border-slate-300"}`}
          />
          {filteredNav.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMenuOpen(false)}
                className={`block text-xs px-3 py-2 rounded-xl font-semibold transition ${
                  active
                    ? "bg-emerald-500 text-slate-950"
                    : dark
                    ? "text-slate-300 hover:bg-slate-800"
                    : "text-slate-700 hover:bg-slate-100"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </aside>

        <div className="flex-1 min-w-0">{children}</div>
      </div>
    </div>
  );
}
