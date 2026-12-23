"use server";

import { revalidatePath } from "next/cache";
import { withSuperAdminContext, withTenantContext, schools, schoolCirculars, messageLogs, auditLogs, eq } from "@nexelimu/db";
import { decryptIntegrations } from "@/lib/vault";
import { uploadSchoolDocument } from "@/lib/storage";
import { normalizeKenyanPhone, dispatchGuardianMessage, Channel } from "@/lib/messaging";

export async function uploadCircularAction(slug: string, schoolId: string, formData: FormData) {
  const title = String(formData.get("title") || "").trim();
  const category = String(formData.get("category") || "NEWSLETTER");
  const summary = String(formData.get("summary") || "").trim() || null;
  const targetAudience = String(formData.get("targetAudience") || "ALL_PARENTS");
  const file = formData.get("file") as File | null;

  if (!title || !file || file.size === 0) throw new Error("Title and document file are required.");

  const fileUrl = await uploadSchoolDocument(slug, file);

  await withTenantContext(schoolId, async (tx) => {
    await tx.insert(schoolCirculars).values({
      schoolId,
      title,
      category,
      summary,
      fileUrl,
      fileName: file.name,
      targetAudience,
    });
    await tx.insert(auditLogs).values({
      schoolId,
      action: "CIRCULAR_UPLOADED",
      targetEntity: "school_circulars",
      metadata: { title, category, fileName: file.name },
    });
  });

  revalidatePath(`/s/${slug}/communications`);
}

export async function sendGuardianAlertAction(input: {
  slug: string;
  schoolId: string;
  studentId?: string;
  recipientName: string;
  recipientPhone: string;
  channel: Channel;
  body: string;
  idempotencyKey: string;
}) {
  const normalized = normalizeKenyanPhone(input.recipientPhone);
  if (!normalized) {
    throw new Error("Invalid Kenyan phone number. Use +2547XXXXXXXX or 07XXXXXXXX.");
  }
  if (!input.body.trim()) throw new Error("Message body cannot be empty.");

  const [schoolRow] = await withSuperAdminContext((tx) => tx.select().from(schools).where(eq(schools.id, input.schoolId)));
  const cfg = decryptIntegrations(schoolRow?.encryptedIntegrations);
  const result = await dispatchGuardianMessage(input.channel, normalized, input.body.trim(), cfg);

  await withTenantContext(input.schoolId, async (tx) => {
    await tx
      .insert(messageLogs)
      .values({
        schoolId: input.schoolId,
        studentId: input.studentId || null,
        recipientName: input.recipientName.trim() || "Parent/Guardian",
        recipientPhone: normalized,
        channel: input.channel,
        body: input.body.trim(),
        idempotencyKey: input.idempotencyKey,
        providerName: result.providerName,
        providerMessageId: result.providerMessageId || null,
        status: result.status,
        errorReason: result.errorReason || null,
      })
      .onConflictDoNothing();

    await tx.insert(auditLogs).values({
      schoolId: input.schoolId,
      action: "GUARDIAN_MESSAGE_DISPATCHED",
      targetEntity: "message_logs",
      metadata: { channel: input.channel, to: normalized, status: result.status },
    });
  });

  revalidatePath(`/s/${input.slug}/communications`);
  return result;
}

export async function retryMessageAction(slug: string, schoolId: string, logId: string) {
  await withTenantContext(schoolId, async (tx) => {
    const [existing] = await tx.select().from(messageLogs).where(eq(messageLogs.id, logId));
    if (!existing) return;

    const [schoolRow] = await withSuperAdminContext((tx) => tx.select().from(schools).where(eq(schools.id, schoolId)));
    const cfg = decryptIntegrations(schoolRow?.encryptedIntegrations);
    const result = await dispatchGuardianMessage(existing.channel, existing.recipientPhone, existing.body, cfg);
    await tx
      .update(messageLogs)
      .set({
        status: result.status,
        providerName: result.providerName,
        providerMessageId: result.providerMessageId || existing.providerMessageId,
        errorReason: result.errorReason || null,
        retryCount: existing.retryCount + 1,
      })
      .where(eq(messageLogs.id, logId));
  });

  revalidatePath(`/s/${slug}/communications`);
}
