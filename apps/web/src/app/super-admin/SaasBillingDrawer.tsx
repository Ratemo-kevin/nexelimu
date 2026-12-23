"use client";

import { useState, useTransition } from "react";
import { triggerSchoolSaasStkAction } from "./actions";

export function SaasBillingDrawer({
  schoolId,
  schoolName,
  activeLearners,
  rateKes,
  defaultPhone,
  expiresAtIso,
}: {
  schoolId: string;
  schoolName: string;
  activeLearners: number;
  rateKes: number;
  defaultPhone?: string | null;
  expiresAtIso?: string | null;
}) {
  const [open, setOpen] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const estimatedTotal = Math.max(1000, activeLearners * rateKes);
  const daysLeft = expiresAtIso
    ? Math.ceil((new Date(expiresAtIso).getTime() - Date.now()) / (1000 * 60 * 60 * 24))
    : 14;

  return (
    <div className="w-full mt-2 pt-2 border-t border-slate-800/60">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-3">
          <span className={`px-2.5 py-0.5 rounded-full font-semibold ${daysLeft <= 3 ? "bg-rose-500/15 text-rose-400" : "bg-emerald-500/15 text-emerald-300"}`}>
            {daysLeft > 0 ? `License: ${daysLeft} days left` : "License EXPIRED"}
          </span>
          <span className="text-slate-400">
            Active Learners: <strong className="text-white">{activeLearners}</strong> × KES {rateKes} ={" "}
            <strong className="text-emerald-400">KES {estimatedTotal.toLocaleString()}</strong>
          </span>
        </div>
        <button
          type="button"
          onClick={() => { setOpen(!open); setMsg(null); }}
          className="text-xs text-emerald-400 hover:text-emerald-300 font-semibold cursor-pointer"
        >
          {open ? "▲ Close SaaS Billing" : "💳 Send SaaS Bill & Owner M-Pesa STK Push"}
        </button>
      </div>

      {open && (
        <form
          action={(fd) => {
            startTransition(async () => {
              try {
                await triggerSchoolSaasStkAction(schoolId, fd);
                setMsg("✓ SaaS Invoice generated & subscription extended by 120 days!");
              } catch (e: unknown) {
                setMsg(`✕ ${e instanceof Error ? e.message : "Billing failed"}`);
              }
            });
          }}
          className="mt-3 bg-slate-950 border border-emerald-500/30 rounded-xl p-4 space-y-3 text-xs"
        >
          <div className="font-semibold text-emerald-300">
            Nexelimu Platform Owner Billing — {schoolName}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-2.5">
            <input name="termLabel" defaultValue="Term 1 2026 SaaS License" required className="bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-2" />
            <input name="amountKes" type="number" defaultValue={estimatedTotal} required className="bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-2 font-mono" />
            <input name="payerPhone" defaultValue={defaultPhone || ""} placeholder="Principal Phone (+2547...)" className="bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-2 font-mono" />
            <select name="mode" className="bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-2">
              <option value="STK_PUSH">Trigger Owner M-Pesa STK Push</option>
              <option value="MARK_PAID">Record Paybill / EFT Paid</option>
            </select>
          </div>
          <div className="flex items-center justify-between">
            {msg ? <span className="text-emerald-400 font-semibold">{msg}</span> : <span className="text-slate-500">Uses Platform Owner Daraja keys from .env.local</span>}
            <button type="submit" disabled={isPending} className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold px-4 py-2 rounded-lg cursor-pointer">
              {isPending ? "Processing..." : "Issue Bill & Extend License"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
