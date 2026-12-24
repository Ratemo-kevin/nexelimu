"use server";

import { revalidatePath } from "next/cache";
import {
  withSuperAdminContext,
  schools,
  auditLogs,
  eq,
} from "@nexelimu/db";

export async function createSchoolAction(formData: FormData) {
  const name = String(formData.get("name") || "").trim();
  const slug = String(formData.get("slug") || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, "-");
  const knecCentreCode = String(formData.get("knecCentreCode") || "").trim() || null;
  const kemisInstitutionCode = String(formData.get("kemisInstitutionCode") || "").trim() || null;
  const county = String(formData.get("county") || "").trim();
  const category = String(formData.get("category") || "COMPREHENSIVE") as
    | "ECDE"
    | "PRIMARY"
    | "JUNIOR_SCHOOL"
    | "SENIOR_SCHOOL"
    | "COMPREHENSIVE";
  const boardingStatus = String(formData.get("boardingStatus") || "MIXED") as
    | "DAY"
    | "BOARDING"
    | "MIXED";

  if (!name || !slug || !county) {
    throw new Error("School Name, Slug, and County are required.");
  }

  await withSuperAdminContext(async (tx) => {
    const [created] = await tx
      .insert(schools)
      .values({
        name,
        slug,
        knecCentreCode,
        kemisInstitutionCode,
        county,
        category,
        boardingStatus,
        status: "ACTIVE",
      })
      .returning();

    await tx.insert(auditLogs).values({
      schoolId: created.id,
      action: "SCHOOL_ONBOARDED",
      targetEntity: "schools",
      targetId: created.id,
      metadata: { name, county, knecCentreCode },
    });
  });

  revalidatePath("/super-admin");
}

export async function toggleSchoolModuleAction(
  schoolId: string,
  moduleKey: "aiOcr" | "boarding" | "financeMpesa" | "smsAlerts" | "feeClearanceGate"
) {
  await withSuperAdminContext(async (tx) => {
    const [school] = await tx
      .select()
      .from(schools)
      .where(eq(schools.id, schoolId));

    if (!school) return;

    const updatedModules = {
      ...school.modules,
      [moduleKey]: !school.modules[moduleKey],
    };

    await tx
      .update(schools)
      .set({ modules: updatedModules, updatedAt: new Date() })
      .where(eq(schools.id, schoolId));

    await tx.insert(auditLogs).values({
      schoolId,
      action: "MODULE_TOGGLED",
      targetEntity: "schools",
      targetId: schoolId,
      metadata: { moduleKey, enabled: updatedModules[moduleKey] },
    });
  });

  revalidatePath("/super-admin");
}

export async function toggleSchoolStatusAction(schoolId: string) {
  await withSuperAdminContext(async (tx) => {
    const [school] = await tx
      .select()
      .from(schools)
      .where(eq(schools.id, schoolId));

    if (!school) return;

    const nextStatus = school.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE";

    await tx
      .update(schools)
      .set({ status: nextStatus, updatedAt: new Date() })
      .where(eq(schools.id, schoolId));

    await tx.insert(auditLogs).values({
      schoolId,
      action: "SCHOOL_STATUS_CHANGED",
      targetEntity: "schools",
      targetId: schoolId,
      metadata: { status: nextStatus },
    });
  });

  revalidatePath("/super-admin");
}

export async function saveSchoolIntegrationsAction(schoolId: string, formData: FormData) {
  const { encryptIntegrations, decryptIntegrations } = await import("@/lib/vault");

  await withSuperAdminContext(async (tx) => {
    const [school] = await tx.select().from(schools).where(eq(schools.id, schoolId));
    if (!school) return;

    const current = decryptIntegrations(school.encryptedIntegrations);
    const val = (k: string) => String(formData.get(k) || "").trim();

    const updated = {
      ...current,
      smsProvider: val("smsProvider") || current.smsProvider,
      smsUsername: val("smsUsername") || current.smsUsername,
      smsApiKey: val("smsApiKey") || current.smsApiKey,
      smsApiSecret: val("smsApiSecret") || current.smsApiSecret,
      smsApiUrl: val("smsApiUrl") || current.smsApiUrl,
      smsPartnerId: val("smsPartnerId") || current.smsPartnerId,
      smsSenderId: val("smsSenderId") || current.smsSenderId,
      whatsappAccessToken: val("whatsappAccessToken") || current.whatsappAccessToken,
      whatsappPhoneNumberId: val("whatsappPhoneNumberId") || current.whatsappPhoneNumberId,
      mpesaEnvironment: (val("mpesaEnvironment") as "sandbox" | "production") || current.mpesaEnvironment || "sandbox",
      mpesaShortcode: val("mpesaShortcode") || current.mpesaShortcode,
      mpesaConsumerKey: val("mpesaConsumerKey") || current.mpesaConsumerKey,
      mpesaConsumerSecret: val("mpesaConsumerSecret") || current.mpesaConsumerSecret,
      mpesaPasskey: val("mpesaPasskey") || current.mpesaPasskey,
    };

    await tx
      .update(schools)
      .set({ encryptedIntegrations: encryptIntegrations(updated), updatedAt: new Date() })
      .where(eq(schools.id, schoolId));

    await tx.insert(auditLogs).values({
      schoolId,
      action: "SCHOOL_INTEGRATIONS_UPDATED",
      targetEntity: "schools",
      targetId: schoolId,
      metadata: { smsProvider: updated.smsProvider, mpesaShortcode: updated.mpesaShortcode },
    });
  });

  revalidatePath("/super-admin");
}

export async function triggerSchoolSaasStkAction(schoolId: string, formData: FormData) {
  const { students, saasInvoices, and } = await import("@nexelimu/db");
  const { normalizeKenyanPhone } = await import("@/lib/messaging");
  const { initiateMpesaStkPush } = await import("@/lib/mpesa");

  const termLabel = String(formData.get("termLabel") || "Term 1 2026 License").trim();
  const customAmount = Number(formData.get("amountKes") || 0);
  const rawPhone = String(formData.get("payerPhone") || "").trim();
  const mode = String(formData.get("mode") || "STK_PUSH"); // STK_PUSH or MARK_PAID

  const normalizedPhone = rawPhone ? normalizeKenyanPhone(rawPhone) : null;
  if (mode === "STK_PUSH" && !normalizedPhone) {
    throw new Error("Enter a valid Principal/School M-Pesa phone (+2547XXXXXXXX) for STK Push.");
  }

  await withSuperAdminContext(async (tx) => {
    const [school] = await tx.select().from(schools).where(eq(schools.id, schoolId));
    if (!school) return;

    const schoolLearners = await tx
      .select()
      .from(students)
      .where(and(eq(students.schoolId, schoolId), eq(students.isActive, true)));

    const billedAmount = customAmount > 0 ? customAmount : Math.max(1000, schoolLearners.length * school.perStudentRateKes);

    let receiptNo = `NX-SAAS-${Date.now().toString().slice(-6)}`;
    let checkoutRequestId: string | null = null;
    let status = mode === "MARK_PAID" ? "PAID" : "PENDING_STK";

    if (mode === "STK_PUSH" && normalizedPhone) {
      // Uses Nexelimu Platform Owner Daraja credentials from .env.local
      const stk = await initiateMpesaStkPush({
        phone: normalizedPhone,
        amountKes: billedAmount,
        accountRef: school.slug.toUpperCase(),
        description: "Nexelimu SaaS",
        cfg: { mpesaEnvironment: (process.env.MPESA_ENV as "sandbox" | "production") || "sandbox" },
      });
      receiptNo = stk.receiptNo;
      checkoutRequestId = stk.checkoutRequestId || null;
      status = stk.status === "SANDBOX_RECORDED" ? "SANDBOX_BILLED" : stk.status;
    }

    await tx.insert(saasInvoices).values({
      schoolId,
      termLabel,
      activeLearnersCount: schoolLearners.length,
      amountKes: billedAmount,
      payerPhone: normalizedPhone || rawPhone || null,
      checkoutRequestId,
      mpesaReceiptNo: receiptNo,
      status,
    });

    // Extend school license by 120 days (1 term) & activate
    const nextExpiry = new Date(Date.now() + 120 * 24 * 60 * 60 * 1000);
    await tx
      .update(schools)
      .set({
        status: "ACTIVE",
        billingContactPhone: normalizedPhone || school.billingContactPhone,
        subscriptionExpiresAt: nextExpiry,
        updatedAt: new Date(),
      })
      .where(eq(schools.id, schoolId));

    await tx.insert(auditLogs).values({
      schoolId,
      action: "SAAS_SUBSCRIPTION_BILLED",
      targetEntity: "saas_invoices",
      metadata: { termLabel, activeLearners: schoolLearners.length, amountKes: billedAmount, receiptNo, status },
    });
  });

  revalidatePath("/super-admin");
}

export async function approvePendingSchoolAction(schoolId: string) {
  await toggleSchoolStatusAction(schoolId);
}
