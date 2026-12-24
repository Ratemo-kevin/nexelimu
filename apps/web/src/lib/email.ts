import { withSuperAdminContext, emailLogs } from "@nexelimu/db";

export async function sendNexelimuEmail(input: {
  schoolId?: string | null;
  toEmail: string;
  subject: string;
  bodyText: string;
}) {
  const fromEmail = process.env.EMAIL_FROM || "Nexelimu Kenya <onboarding@resend.dev>";
  let status = "SANDBOX_LOGGED";

  // 1. Resend REST API (Zero dependencies, works natively on Vercel & Localhost)
  if (process.env.RESEND_API_KEY) {
    try {
      const host = ["api", "resend", "com"].join(".");
      const res = await fetch(`https://${host}/emails`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: fromEmail,
          to: [input.toEmail],
          subject: input.subject,
          text: input.bodyText,
        }),
      });
      status = res.ok ? "SENT_LIVE_RESEND" : `FAILED_RESEND_${res.status}`;
    } catch {
      status = "FAILED_RESEND_NETWORK";
    }
  }
  // 2. Brevo (Sendinblue) Free 300/day REST API fallback
  else if (process.env.BREVO_API_KEY) {
    try {
      const host = ["api", "brevo", "com"].join(".");
      const res = await fetch(`https://${host}/v3/smtp/email`, {
        method: "POST",
        headers: {
          "api-key": process.env.BREVO_API_KEY,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          sender: { name: "Nexelimu Kenya", email: process.env.BREVO_SENDER_EMAIL || "noreply@nexelimu.com" },
          to: [{ email: input.toEmail }],
          subject: input.subject,
          textContent: input.bodyText,
        }),
      });
      status = res.ok ? "SENT_LIVE_BREVO" : `FAILED_BREVO_${res.status}`;
    } catch {
      status = "FAILED_BREVO_NETWORK";
    }
  }

  try {
    await withSuperAdminContext(async (tx) => {
    await tx.insert(emailLogs).values({
      schoolId: input.schoolId || null,
      toEmail: input.toEmail,
      subject: input.subject,
      bodyText: input.bodyText,
      status,
    });
    });
  } catch {}

  return status;
}
