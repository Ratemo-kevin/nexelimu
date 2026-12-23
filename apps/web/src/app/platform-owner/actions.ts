"use server";

import crypto from "crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { withSuperAdminContext, appUsers, passwordResets, eq, and } from "@nexelimu/db";
import { hashPassword, verifyPassword } from "@/lib/auth";
import { sendNexelimuEmail } from "@/lib/email";
import { assertRateLimit, assertStrongPassword, generateSixDigitOtp, hashOtp } from "@/lib/security";

const OWNER_COOKIE = "nexelimu_owner_session";

function getOwnerSecret(): string {
  return process.env.NEON_REALTIME_SECRET || process.env.NEXELIMU_MASTER_ENCRYPTION_KEY || "nexelimu-owner-secret";
}

async function setOwnerSession(email: string) {
  const payload = Buffer.from(JSON.stringify({ email, role: "SUPER_ADMIN", ts: Date.now() })).toString("base64url");
  const sig = crypto.createHmac("sha256", getOwnerSecret()).update(payload).digest("base64url");
  const store = await cookies();
  store.set(OWNER_COOKIE, `${payload}.${sig}`, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 12,
  });
}

export async function loginPlatformOwnerAction(formData: FormData) {
  const email = String(formData.get("email") || "").trim().toLowerCase();
  const password = String(formData.get("password") || "");
  const setupKey = String(formData.get("setupKey") || "").trim();
  assertRateLimit(`owner_login_${email}`, 6);

  const envEmail = (process.env.OWNER_EMAIL || "").trim().toLowerCase();
  const envPass = (process.env.OWNER_PASSWORD || "").trim();

  await withSuperAdminContext(async (tx) => {
    const existingAdmins = await tx.select().from(appUsers).where(eq(appUsers.role, "SUPER_ADMIN"));

    // 1. Direct .env.local / Vercel env bootstrap & sync
    if (envEmail && envPass && email === envEmail && password === envPass) {
      const existing = existingAdmins.find((a) => a.email === envEmail);
      if (!existing) {
        await tx.insert(appUsers).values({
          role: "SUPER_ADMIN",
          fullName: "Nexelimu Platform Owner",
          email: envEmail,
          passwordHash: hashPassword(envPass),
          isApproved: true,
        });
      }
      await setOwnerSession(envEmail);
      return;
    }

    // 2. First-time UI setup via OWNER_SETUP_KEY
    if (existingAdmins.length === 0) {
      if (!process.env.OWNER_SETUP_KEY || setupKey !== process.env.OWNER_SETUP_KEY) {
        throw new Error("Invalid credentials.");
      }
      assertStrongPassword(password);
      await tx.insert(appUsers).values({
        role: "SUPER_ADMIN",
        fullName: "Nexelimu Platform Owner",
        email,
        passwordHash: hashPassword(password),
        isApproved: true,
      });
      await setOwnerSession(email);
      return;
    }

    // 3. Standard database password verification (including after OTP password reset)
    const owner = existingAdmins.find((a) => a.email === email);
    if (!owner || !verifyPassword(password, owner.passwordHash)) {
      throw new Error("Invalid Platform Owner email or password.");
    }
    await setOwnerSession(owner.email);
  });

  redirect("/super-admin");
}

export async function logoutPlatformOwnerAction() {
  const store = await cookies();
  store.delete(OWNER_COOKIE);
  redirect("/platform-owner/login");
}

export async function requestOwnerResetAction(formData: FormData) {
  const email = String(formData.get("email") || "").trim().toLowerCase();
  assertRateLimit(`owner_otp_${email}`, 4);

  let devCode = "";

  await withSuperAdminContext(async (tx) => {
    const [owner] = await tx
      .select()
      .from(appUsers)
      .where(and(eq(appUsers.email, email), eq(appUsers.role, "SUPER_ADMIN")));
    if (!owner) return;

    const { code, codeHash } = generateSixDigitOtp();
    devCode = code;
    await tx.insert(passwordResets).values({
      userId: owner.id,
      token: codeHash,
      expiresAt: new Date(Date.now() + 15 * 60 * 1000),
    });

    await sendNexelimuEmail({
      toEmail: owner.email,
      subject: `Nexelimu Owner Recovery Code: ${code}`,
      bodyText: `Platform Owner Security Code: ${code}\nExpires in 15 minutes.`,
    });
  });

  const qp = new URLSearchParams({ step: "verify", email });
  if (devCode && !process.env.RESEND_API_KEY && !process.env.BREVO_API_KEY) {
    qp.set("sandboxCode", devCode);
  }
  redirect(`/platform-owner/forgot-password?${qp.toString()}`);
}

export async function completeOwnerResetAction(formData: FormData) {
  const email = String(formData.get("email") || "").trim().toLowerCase();
  const code = String(formData.get("code") || "").trim();
  const newPassword = String(formData.get("newPassword") || "");

  assertRateLimit(`owner_verify_${email}`, 5);
  assertStrongPassword(newPassword);

  await withSuperAdminContext(async (tx) => {
    const [owner] = await tx
      .select()
      .from(appUsers)
      .where(and(eq(appUsers.email, email), eq(appUsers.role, "SUPER_ADMIN")));
    if (!owner) throw new Error("Invalid owner email or security code.");

    const [resetRow] = await tx
      .select()
      .from(passwordResets)
      .where(and(eq(passwordResets.userId, owner.id), eq(passwordResets.token, hashOtp(code))));

    if (!resetRow || resetRow.usedAt || new Date(resetRow.expiresAt).getTime() < Date.now()) {
      throw new Error("Invalid or expired 6-digit code.");
    }

    await tx.update(appUsers).set({ passwordHash: hashPassword(newPassword) }).where(eq(appUsers.id, owner.id));
    await tx.update(passwordResets).set({ usedAt: new Date() }).where(eq(passwordResets.id, resetRow.id));
  });

  redirect("/platform-owner/login?reset=1");
}
