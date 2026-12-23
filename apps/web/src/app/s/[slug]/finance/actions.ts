"use server";

import { revalidatePath } from "next/cache";
import {
  withSuperAdminContext,
  withTenantContext,
  schools,
  students,
  feeStructures,
  feeInvoices,
  feePayments,
  auditLogs,
  eq,
  and,
  sql,
} from "@nexelimu/db";
import { decryptIntegrations } from "@/lib/vault";
import { normalizeKenyanPhone } from "@/lib/messaging";
import { initiateMpesaStkPush } from "@/lib/mpesa";

export async function createFeeStructureAction(slug: string, schoolId: string, formData: FormData) {
  const title = String(formData.get("title") || "").trim();
  const term = String(formData.get("term") || "Term 1");
  const boardingType = String(formData.get("boardingType") || "BOARDING") as "BOARDING" | "DAY";
  const amountKes = Number(formData.get("amountKes") || 0);
  if (!title || amountKes <= 0) throw new Error("Fee title and positive KES amount are required.");

  await withTenantContext(schoolId, async (tx) => {
    const [created] = await tx
      .insert(feeStructures)
      .values({ schoolId, title, term, boardingType, amountKes })
      .returning();

    // Auto-bill matching active learners for this term
    const matchingStudents = await tx
      .select()
      .from(students)
      .where(and(eq(students.isActive, true), eq(students.boardingType, boardingType)));

    for (const st of matchingStudents) {
      await tx
        .insert(feeInvoices)
        .values({ schoolId, studentId: st.id, structureId: created.id, term, billedKes: amountKes, paidKes: 0 })
        .onConflictDoUpdate({
          target: [feeInvoices.schoolId, feeInvoices.studentId, feeInvoices.term, feeInvoices.academicYear],
          set: { billedKes: amountKes, structureId: created.id, updatedAt: new Date() },
        });
    }

    await tx.insert(auditLogs).values({
      schoolId,
      action: "FEE_STRUCTURE_BILLED",
      targetEntity: "fee_structures",
      targetId: created.id,
      metadata: { title, term, boardingType, amountKes, billedCount: matchingStudents.length },
    });
  });

  revalidatePath(`/s/${slug}/finance`);
}

export async function recordOrTriggerMpesaAction(slug: string, schoolId: string, formData: FormData) {
  const studentId = String(formData.get("studentId") || "").trim();
  const amountKes = Number(formData.get("amountKes") || 0);
  const channel = String(formData.get("channel") || "MPESA_STK") as "MPESA_STK" | "MPESA_PAYBILL" | "BANK_SLIP" | "CASH";
  const rawPhone = String(formData.get("payerPhone") || "").trim();
  const manualReceipt = String(formData.get("mpesaReceiptNo") || "").trim().toUpperCase();

  if (!studentId || amountKes <= 0) throw new Error("Select a learner and enter a valid KES amount.");

  const [school] = await withSuperAdminContext((tx) => tx.select().from(schools).where(eq(schools.id, schoolId)));
  const cfg = decryptIntegrations(school?.encryptedIntegrations);

  await withTenantContext(schoolId, async (tx) => {
    const [student] = await tx.select().from(students).where(eq(students.id, studentId));
    if (!student) throw new Error("Learner not found.");

    let receiptNo = manualReceipt || `RCP-${Date.now().toString().slice(-7)}`;
    let checkoutRequestId: string | null = null;
    let status: "PENDING_STK" | "CONFIRMED_VERIFIED" | "FAILED" | "SANDBOX_RECORDED" = "CONFIRMED_VERIFIED";
    let normalizedPhone: string | null = null;

    if (channel === "MPESA_STK") {
      normalizedPhone = normalizeKenyanPhone(rawPhone);
      if (!normalizedPhone) throw new Error("Valid Kenyan phone (+2547XXXXXXXX) required for M-Pesa STK Push.");
      const stk = await initiateMpesaStkPush({
        phone: normalizedPhone,
        amountKes,
        accountRef: student.admissionNumber,
        description: `${school.name} Fees`,
        cfg,
      });
      receiptNo = stk.receiptNo;
      checkoutRequestId = stk.checkoutRequestId || null;
      status = stk.status;
    }

    await tx.insert(feePayments).values({
      schoolId,
      studentId,
      amountKes,
      channel,
      mpesaReceiptNo: receiptNo,
      checkoutRequestId,
      payerPhone: normalizedPhone || rawPhone || null,
      status,
    });

    if (status === "CONFIRMED_VERIFIED" || status === "SANDBOX_RECORDED") {
      await tx
        .insert(feeInvoices)
        .values({ schoolId, studentId, term: "Term 1", billedKes: 0, paidKes: amountKes })
        .onConflictDoUpdate({
          target: [feeInvoices.schoolId, feeInvoices.studentId, feeInvoices.term, feeInvoices.academicYear],
          set: { paidKes: sql`${feeInvoices.paidKes} + ${amountKes}`, updatedAt: new Date() },
        });
    }

    await tx.insert(auditLogs).values({
      schoolId,
      action: "FEE_PAYMENT_LOGGED",
      targetEntity: "fee_payments",
      metadata: { admissionNumber: student.admissionNumber, amountKes, channel, receiptNo, status },
    });
  });

  revalidatePath(`/s/${slug}/finance`);
}
