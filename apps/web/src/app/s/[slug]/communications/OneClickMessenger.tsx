"use client";

import { useState, useTransition } from "react";
import { sendGuardianAlertAction } from "./actions";

export type ContactCandidate = {
  studentId: string;
  admissionNumber: string;
  studentName: string;
  guardianName: string;
  guardianPhone: string;
  contextTag?: string;
};

export function OneClickMessenger({
  slug,
  schoolId,
  schoolName,
  contacts,
  smsReady,
  waReady,
}: {
  slug: string;
  schoolId: string;
  schoolName: string;
  contacts: ContactCandidate[];
  smsReady: boolean;
  waReady: boolean;
}) {
  const [selectedId, setSelectedId] = useState(contacts[0]?.studentId || "");
  const [channel, setChannel] = useState<"SMS" | "WHATSAPP">("SMS");
  const [phone, setPhone] = useState(contacts[0]?.guardianPhone || "");
  const [recipientName, setRecipientName] = useState(contacts[0]?.guardianName || "");
  const [body, setBody] = useState(() => {
    const first = contacts[0];
    return first
      ? `Dear ${first.guardianName}, ${schoolName} notifies you regarding ${first.studentName} (${first.admissionNumber}). Please contact the school office for details.`
      : "";
  });
  const [confirmed, setConfirmed] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function selectStudent(stId: string) {
    setSelectedId(stId);
    setConfirmed(false);
    setFeedback(null);
    const found = contacts.find((c) => c.studentId === stId);
    if (!found) return;
    setPhone(found.guardianPhone);
    setRecipientName(found.guardianName);
    if (found.contextTag === "ABSENT TODAY") {
      setBody(`Dear ${found.guardianName}, ${schoolName} alerts you that ${found.studentName} (${found.admissionNumber}) was marked ABSENT during today's roll call. Kindly confirm their whereabouts.`);
    } else if (found.contextTag === "EXEAT OUT") {
      setBody(`Dear ${found.guardianName}, this confirms an official Gate Exeat Pass has been issued for ${found.studentName} (${found.admissionNumber}) at ${schoolName}.`);
    } else {
      setBody(`Dear ${found.guardianName}, message from ${schoolName} regarding ${found.studentName} (${found.admissionNumber}): `);
    }
  }

  function handleSend() {
    if (!confirmed) return;
    setFeedback(null);
    const idempotencyKey = `${selectedId}_${channel}_${Date.now()}`;
    startTransition(async () => {
      try {
        const res = await sendGuardianAlertAction({
          slug,
          schoolId,
          studentId: selectedId || undefined,
          recipientName,
          recipientPhone: phone,
          channel,
          body,
          idempotencyKey,
        });
        setConfirmed(false);
        setFeedback(
          res.status === "SENT_VERIFIED"
            ? `✓ Delivered via ${res.providerName} (ID: ${res.providerMessageId})`
            : `⚠ Logged in Sandbox Mode (${res.errorReason})`
        );
      } catch (err: unknown) {
        setFeedback(`✕ ${err instanceof Error ? err.message : "Dispatch failed"}`);
      }
    });
  }

  const flagged = contacts.filter((c) => c.contextTag);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2 text-[11px]">
        <span className={`px-2.5 py-1 rounded-full border ${smsReady ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-300" : "bg-amber-500/15 border-amber-500/40 text-amber-300"}`}>
          SMS Gateway: {smsReady ? "Live Provider Configured" : "Sandbox (Awaiting API Key)"}
        </span>
        <span className={`px-2.5 py-1 rounded-full border ${waReady ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-300" : "bg-amber-500/15 border-amber-500/40 text-amber-300"}`}>
          WhatsApp Gateway: {waReady ? "Live Provider Configured" : "Sandbox (Awaiting Token)"}
        </span>
      </div>

      {flagged.length > 0 && (
        <div className="bg-rose-950/30 border border-rose-500/30 rounded-xl p-3 space-y-1.5">
          <div className="text-xs font-semibold text-rose-300">Quick-Alert Today&apos;s Absentees &amp; Exeat Learners:</div>
          <div className="flex flex-wrap gap-1.5">
            {flagged.map((f) => (
              <button
                key={f.studentId}
                type="button"
                onClick={() => selectStudent(f.studentId)}
                className="text-xs bg-slate-950 hover:border-rose-400 border border-slate-800 px-2.5 py-1 rounded-lg cursor-pointer"
              >
                {f.studentName} <span className="text-rose-400 font-semibold">[{f.contextTag}]</span>
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-xs">
        <select value={selectedId} onChange={(e) => selectStudent(e.target.value)} className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-2">
          <option value="">-- Select Learner / Guardian --</option>
          {contacts.map((c) => (
            <option key={c.studentId} value={c.studentId}>{c.admissionNumber} — {c.studentName}</option>
          ))}
        </select>
        <input value={recipientName} onChange={(e) => setRecipientName(e.target.value)} placeholder="Guardian Name" className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-2" />
        <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+2547XXXXXXXX" className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 font-mono" />
      </div>

      <div className="flex gap-2">
        {(["SMS", "WHATSAPP"] as const).map((ch) => (
          <button
            key={ch}
            type="button"
            onClick={() => { setChannel(ch); setConfirmed(false); }}
            className={`text-xs px-3.5 py-1.5 rounded-lg font-semibold cursor-pointer ${channel === ch ? "bg-indigo-500 text-white" : "bg-slate-950 border border-slate-800 text-slate-400"}`}
          >
            {ch === "SMS" ? "SMS Alert" : "WhatsApp Message"}
          </button>
        ))}
      </div>

      <textarea
        rows={3}
        value={body}
        onChange={(e) => { setBody(e.target.value); setConfirmed(false); }}
        placeholder="Review and edit parent message before sending..."
        className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-xs"
      />

      <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
        <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} />
        I have reviewed the recipient phone number ({phone || "none"}) and message content.
      </label>

      <div className="flex items-center justify-between gap-3">
        {feedback ? <span className="text-xs text-amber-300">{feedback}</span> : <span />}
        <button
          type="button"
          disabled={!confirmed || isPending || !phone}
          onClick={handleSend}
          className="bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 font-bold text-xs px-5 py-2.5 rounded-xl cursor-pointer"
        >
          {isPending ? "Dispatching..." : `Confirm & Send ${channel}`}
        </button>
      </div>
    </div>
  );
}
