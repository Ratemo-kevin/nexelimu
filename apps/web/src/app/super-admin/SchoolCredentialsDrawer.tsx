"use client";

import { useState, useTransition } from "react";
import { saveSchoolIntegrationsAction } from "./actions";

export function SchoolCredentialsDrawer({
  schoolId,
  schoolName,
  summary,
}: {
  schoolId: string;
  schoolName: string;
  summary: { smsProvider?: string; hasSmsKey: boolean; hasWaToken: boolean; mpesaShortcode?: string; hasMpesaKey: boolean };
}) {
  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState(false);
  const [isPending, startTransition] = useTransition();

  return (
    <div className="w-full mt-3 pt-3 border-t border-slate-800/80">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap gap-2">
          <span className={`px-2 py-0.5 rounded border ${summary.hasSmsKey ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300" : "bg-slate-950 border-slate-800 text-slate-400"}`}>
            SMS: {summary.smsProvider || "Not Set"} {summary.hasSmsKey ? "✓" : ""}
          </span>
          <span className={`px-2 py-0.5 rounded border ${summary.hasWaToken ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300" : "bg-slate-950 border-slate-800 text-slate-400"}`}>
            WhatsApp: {summary.hasWaToken ? "Configured ✓" : "Not Set"}
          </span>
          <span className={`px-2 py-0.5 rounded border ${summary.hasMpesaKey ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300" : "bg-slate-950 border-slate-800 text-slate-400"}`}>
            M-Pesa Paybill/Till: {summary.mpesaShortcode || "Not Set"} {summary.hasMpesaKey ? "✓" : ""}
          </span>
        </div>
        <button
          type="button"
          onClick={() => { setOpen(!open); setSaved(false); }}
          className="text-xs text-amber-400 hover:text-amber-300 font-semibold cursor-pointer"
        >
          {open ? "▲ Close API Keys Vault" : "🔑 Configure School SMS, WhatsApp & M-Pesa APIs"}
        </button>
      </div>

      {open && (
        <form
          action={(fd) => {
            startTransition(async () => {
              await saveSchoolIntegrationsAction(schoolId, fd);
              setSaved(true);
            });
          }}
          className="mt-3 bg-slate-950 border border-amber-500/30 rounded-xl p-4 space-y-4 text-xs"
        >
          <div className="text-amber-300 font-semibold">
            AES-256 Encrypted Integration Vault — {schoolName} (Leave blank to keep existing saved secret)
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-2.5">
            <select name="smsProvider" defaultValue={summary.smsProvider || ""} className="bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-2">
              <option value="">-- Select SMS Gateway --</option>
              <option value="AFRICASTALKING">Africa&apos;s Talking</option>
              <option value="ADVANTA">AdvantaSMS</option>
              <option value="TEXTSMS">TextSMS Kenya</option>
              <option value="CELCOM">Celcom Africa</option>
              <option value="HOSTPINNACLE">HostPinnacle</option>
              <option value="SMSLEOPARD">SMSLeopard</option>
              <option value="MOBITECH">Mobitech Technologies</option>
            </select>
            <input name="smsUsername" placeholder="AT Username (e.g., sandbox or appname)" className="bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-2" />
            <input name="smsApiKey" type="password" placeholder={summary.hasSmsKey ? "•••••••• (Saved)" : "SMS API Key *"} className="bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-2" />
            <input name="smsSenderId" placeholder="Sender ID / Shortcode (e.g., ALLIANCE)" className="bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-2" />
            <input name="smsApiSecret" type="password" placeholder="API Secret (SMSLeopard)" className="bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-2" />
            <input name="smsPartnerId" placeholder="Partner ID (Advanta / TextSMS)" className="bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-2" />
            <input name="smsApiUrl" placeholder="Custom REST Endpoint URL (Optional)" className="md:col-span-2 bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-2" />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 pt-2 border-t border-slate-800">
            <input name="whatsappPhoneNumberId" placeholder="WhatsApp Phone Number ID (Meta Cloud)" className="bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-2" />
            <input name="whatsappAccessToken" type="password" placeholder={summary.hasWaToken ? "•••••••• (Saved)" : "WhatsApp Cloud Access Token"} className="bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-2" />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-5 gap-2.5 pt-2 border-t border-slate-800">
            <select name="mpesaEnvironment" className="bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-2">
              <option value="sandbox">Daraja Sandbox</option>
              <option value="production">Daraja Production</option>
            </select>
            <input name="mpesaShortcode" defaultValue={summary.mpesaShortcode || ""} placeholder="Paybill / Till No. (e.g., 174379)" className="bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-2" />
            <input name="mpesaConsumerKey" type="password" placeholder={summary.hasMpesaKey ? "•••••••• (Saved)" : "Daraja Consumer Key"} className="bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-2" />
            <input name="mpesaConsumerSecret" type="password" placeholder="Daraja Consumer Secret" className="bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-2" />
            <input name="mpesaPasskey" type="password" placeholder="Daraja Lipa Na M-Pesa Passkey" className="bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-2" />
          </div>

          <div className="flex items-center justify-between pt-1">
            {saved ? <span className="text-emerald-400 font-semibold">✓ Encrypted &amp; saved to school vault!</span> : <span />}
            <button type="submit" disabled={isPending} className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold px-4 py-2 rounded-lg cursor-pointer">
              {isPending ? "Encrypting..." : "Save Encrypted API Keys"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
