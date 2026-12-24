"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import {
  withSuperAdminContext,
  withTenantContext,
  schools,
  students,
  appUsers,
  passwordResets,
  auditLogs,
  eq,
  or,
  and,
} from "@nexelimu/db";
import { hashPassword, verifyPassword, createSessionCookie, clearSessionCookie } from "@/lib/auth";
import { sendNexelimuEmail } from "@/lib/email";
import { assertRateLimit, assertStrongPassword, generateSixDigitOtp, hashOtp } from "@/lib/security";

export async function registerSchoolWithAdminAction(formData: FormData) {
  try {
  const schoolName = String(formData.get("schoolName") || "").trim();
  const slug = String(formData.get("slug") || "").trim().toLowerCase().replace(/[^a-z0-9-]/g, "-");
  const county = String(formData.get("county") || "").trim();
  const knecCentreCode = String(formData.get("knecCentreCode") || "").trim() || null;
  const adminName = String(formData.get("adminName") || "").trim();
  const email = String(formData.get("email") || "").trim().toLowerCase();
  const phone = String(formData.get("phone") || "").trim();
  const password = String(formData.get("password") || "");

  assertRateLimit(`reg_school_${email}`, 4);
  if (!schoolName || !slug || !county || !adminName || !email) {
    throw new Error("All required school and administrator fields must be completed.");
  }
  assertStrongPassword(password);

  await withSuperAdminContext(async (tx) => {
    const [createdSchool] = await tx
      .insert(schools)
      .values({
        name: schoolName,
        slug,
        county,
        knecCentreCode,
        billingContactPhone: phone || null,
        status: "PENDING_APPROVAL",
      })
      .returning();

    await tx.insert(appUsers).values({
      schoolId: createdSchool.id,
      role: "MAIN_ADMIN",
      fullName: adminName,
      email,
      phone: phone || null,
      passwordHash: hashPassword(password),
      isApproved: true,
    });

    await tx.insert(auditLogs).values({
      schoolId: createdSchool.id,
      action: "SCHOOL_SUBMITTED_FOR_APPROVAL",
      targetEntity: "schools",
      targetId: createdSchool.id,
      metadata: { schoolName, slug, adminEmail: email },
    });

    await sendNexelimuEmail({
      schoolId: createdSchool.id,
      toEmail: email,
      subject: `Submission Received — ${schoolName}`,
      bodyText: `Hello ${adminName},\n\nThank you for submitting ${schoolName} (School Code: ${slug}). Your application is under review. You will receive an email notification once approved.`,
    });
  });

  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Could not submit school registration.";
    redirect("/register-school?error=" + encodeURIComponent(msg.includes("unique") ? "School Code or Email is already registered." : msg));
  }
  redirect("/login?submitted=school");
}

export async function joinWithSchoolCodeAction(formData: FormData) {
  try {
  const schoolCode = String(formData.get("schoolCode") || "").trim().toLowerCase();
  const role = String(formData.get("role") || "STUDENT") as "TEACHER" | "STUDENT";
  const fullName = String(formData.get("fullName") || "").trim();
  const email = String(formData.get("email") || "").trim().toLowerCase();
  const phone = String(formData.get("phone") || "").trim();
  const admissionNumber = String(formData.get("admissionNumber") || "").trim().toUpperCase();
  const password = String(formData.get("password") || "");

  assertRateLimit(`join_${email}`, 5);
  if (!schoolCode || !fullName || !email) {
    throw new Error("School selection, Full Name, and Email are required.");
  }
  assertStrongPassword(password);

  await withSuperAdminContext(async (tx) => {
    const [school] = await tx
      .select()
      .from(schools)
      .where(or(eq(schools.slug, schoolCode), eq(schools.knecCentreCode, schoolCode.toUpperCase())));

    if (!school || school.status !== "ACTIVE") {
      throw new Error("Selected school is invalid or not yet active.");
    }

    let linkedStudentId: string | null = null;
    if (role === "STUDENT" && admissionNumber) {
      const [st] = await tx
        .select()
        .from(students)
        .where(and(eq(students.schoolId, school.id), eq(students.admissionNumber, admissionNumber)));
      if (st) linkedStudentId = st.id;
    }

    // Requires approval by the school's own ICT Champion / Main Admin
    await tx.insert(appUsers).values({
      schoolId: school.id,
      studentId: linkedStudentId,
      role,
      fullName,
      email,
      phone: phone || null,
      passwordHash: hashPassword(password),
      isApproved: false,
    });

    await tx.insert(auditLogs).values({
      schoolId: school.id,
      action: "USER_AWAITING_ICT_APPROVAL",
      targetEntity: "app_users",
      metadata: { role, fullName, email, admissionNumber },
    });

    await sendNexelimuEmail({
      schoolId: school.id,
      toEmail: email,
      subject: `Registration Submitted — ${school.name}`,
      bodyText: `Hello ${fullName},\n\nYour ${role === "TEACHER" ? "Teacher" : "Student"} registration for ${school.name} has been submitted to your school's ICT & Admin desk for verification.\n\nYou will be able to sign in once approved by your school.`,
    });
  });

  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Registration failed.";
    redirect("/join?error=" + encodeURIComponent(msg.includes("unique") ? "This email is already registered." : msg));
  }
  redirect("/login?submitted=member");
}

export async function approveSchoolMemberAction(slug: string, schoolId: string, userId: string) {
  await withSuperAdminContext(async (tx) => {
    const [user] = await tx.select().from(appUsers).where(and(eq(appUsers.id, userId), eq(appUsers.schoolId, schoolId)));
    const [school] = await tx.select().from(schools).where(eq(schools.id, schoolId));
    if (!user || !school) return;

    await tx.update(appUsers).set({ isApproved: true }).where(eq(appUsers.id, userId));

    await sendNexelimuEmail({
      schoolId,
      toEmail: user.email,
      subject: `Approved: Your ${school.name} Portal Account is Active`,
      bodyText: `Hello ${user.fullName},\n\nYour school's ICT & Admin team has approved your ${user.role} account for ${school.name}. You can now sign in with your email and password.`,
    });
  });

  await withTenantContext(schoolId, async (tx) => {
    await tx.insert(auditLogs).values({
      schoolId,
      action: "ICT_APPROVED_PORTAL_USER",
      targetEntity: "app_users",
      targetId: userId,
    });
  });

  revalidatePath(`/s/${slug}`);
}

export async function loginUserAction(formData: FormData) {
  let dest = "";
  try {
  const email = String(formData.get("email") || "").trim().toLowerCase();
  const password = String(formData.get("password") || "");
  assertRateLimit(`login_${email}`, 6);

  let targetSlug = "";
  let targetRole = "TEACHER";

  await withSuperAdminContext(async (tx) => {
    const [user] = await tx.select().from(appUsers).where(eq(appUsers.email, email));
    if (!user || !verifyPassword(password, user.passwordHash)) {
      throw new Error("Invalid email or password.");
    }
    if (!user.schoolId) throw new Error("Account is not linked to a school.");

    const [school] = await tx.select().from(schools).where(eq(schools.id, user.schoolId));
    if (!school || school.status === "PENDING_APPROVAL") {
      throw new Error("Your school registration is still awaiting approval.");
    }
    if (school.status === "SUSPENDED") {
      throw new Error("This school workspace is currently suspended.");
    }
    if (!user.isApproved) {
      throw new Error(`Your account is awaiting approval from ${school.name}'s ICT / Admin office.`);
    }

    await createSessionCookie({
      userId: user.id,
      schoolSlug: school.slug,
      role: user.role,
      fullName: user.fullName,
      email: user.email,
    });
    targetSlug = school.slug;
    targetRole = user.role;
  });

    dest = targetRole === "STUDENT" ? `/s/${targetSlug}/portal` : `/s/${targetSlug}`;
  } catch (err: unknown) {
    const m = err instanceof Error ? err.message : "Sign in failed.";
    redirect("/login?error=" + encodeURIComponent(m));
  }
  redirect(dest);
}

export async function logoutUserAction() {
  await clearSessionCookie();
  redirect("/login");
}

export async function requestPasswordResetAction(formData: FormData) {
  const email = String(formData.get("email") || "").trim().toLowerCase();
  if (!email) throw new Error("Enter your registered email address.");
  assertRateLimit(`otp_req_${email}`, 4);

  let devCode = "";

  await withSuperAdminContext(async (tx) => {
    const [user] = await tx.select().from(appUsers).where(eq(appUsers.email, email));
    if (!user) return;

    const { code, codeHash } = generateSixDigitOtp();
    devCode = code;
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000); // 15-minute expiry
    await tx.insert(passwordResets).values({ userId: user.id, token: codeHash, expiresAt });

    await sendNexelimuEmail({
      schoolId: user.schoolId,
      toEmail: user.email,
      subject: `Nexelimu Security Code: ${code}`,
      bodyText: `Hello ${user.fullName},\n\nYour 6-digit security verification code to reset your password is:\n\n${code}\n\nThis code expires in 15 minutes. Never share this code with anyone.`,
    });
  });

  const qp = new URLSearchParams({ step: "verify", email });
  if (devCode && !process.env.RESEND_API_KEY) qp.set("sandboxCode", devCode);
  redirect(`/forgot-password?${qp.toString()}`);
}

export async function completePasswordResetAction(formData: FormData) {
  const email = String(formData.get("email") || "").trim().toLowerCase();
  const code = String(formData.get("code") || "").trim();
  const newPassword = String(formData.get("newPassword") || "");

  assertRateLimit(`otp_verify_${email}`, 5);
  assertStrongPassword(newPassword);

  await withSuperAdminContext(async (tx) => {
    const [user] = await tx.select().from(appUsers).where(eq(appUsers.email, email));
    if (!user) throw new Error("Invalid verification code or email.");

    const codeHash = hashOtp(code);
    const [resetRow] = await tx
      .select()
      .from(passwordResets)
      .where(and(eq(passwordResets.userId, user.id), eq(passwordResets.token, codeHash)));

    if (!resetRow || resetRow.usedAt || new Date(resetRow.expiresAt).getTime() < Date.now()) {
      throw new Error("Invalid or expired 6-digit code. Click Resend Code to get a new one.");
    }

    await tx.update(appUsers).set({ passwordHash: hashPassword(newPassword) }).where(eq(appUsers.id, user.id));
    await tx.update(passwordResets).set({ usedAt: new Date() }).where(eq(passwordResets.id, resetRow.id));
  });

  revalidatePath("/login");
  redirect("/login?reset=success");
}
