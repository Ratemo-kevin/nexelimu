"use server";

import crypto from "crypto";
import { revalidatePath } from "next/cache";
import {
  withTenantContext,
  dormitories,
  dormAllocations,
  exeatPasses,
  sickbayVisits,
  students,
  attendanceSessions,
  attendanceRecords,
  auditLogs,
  eq,
  and,
} from "@nexelimu/db";

async function syncLearnerAttendanceStatus(
  tx: Parameters<Parameters<typeof withTenantContext>[1]>[0],
  schoolId: string,
  studentId: string,
  status: "EXCUSED_EXEAT" | "SICKBAY",
  note: string
) {
  const [student] = await tx.select().from(students).where(eq(students.id, studentId));
  if (!student || !student.streamId) return;

  const today = new Date().toISOString().slice(0, 10);
  const [session] = await tx
    .insert(attendanceSessions)
    .values({
      schoolId,
      streamId: student.streamId,
      attendanceDate: today,
      sessionType: "MORNING",
      clientSyncId: `boarding_sync_${student.streamId}_${today}`,
    })
    .onConflictDoUpdate({
      target: [
        attendanceSessions.schoolId,
        attendanceSessions.streamId,
        attendanceSessions.attendanceDate,
        attendanceSessions.sessionType,
      ],
      set: { updatedAt: new Date() },
    })
    .returning();

  await tx
    .insert(attendanceRecords)
    .values({
      schoolId,
      sessionId: session.id,
      studentId,
      status,
      note,
      clientUpdatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: [attendanceRecords.sessionId, attendanceRecords.studentId],
      set: { status, note, clientUpdatedAt: new Date(), updatedAt: new Date() },
    });
}

export async function createDormAction(slug: string, schoolId: string, formData: FormData) {
  const name = String(formData.get("name") || "").trim();
  const gender = String(formData.get("gender") || "MALE");
  const capacity = Number(formData.get("capacity") || 60);
  if (!name) throw new Error("Dormitory/House name is required.");

  await withTenantContext(schoolId, async (tx) => {
    await tx.insert(dormitories).values({ schoolId, name, gender, capacity });
    await tx.insert(auditLogs).values({
      schoolId,
      action: "DORM_CREATED",
      targetEntity: "dormitories",
      metadata: { name, gender, capacity },
    });
  });
  revalidatePath(`/s/${slug}/boarding`);
}

export async function assignBedAction(slug: string, schoolId: string, formData: FormData) {
  const studentId = String(formData.get("studentId") || "").trim();
  const dormId = String(formData.get("dormId") || "").trim();
  const bedNumber = String(formData.get("bedNumber") || "").trim() || null;
  if (!studentId || !dormId) throw new Error("Student and Dormitory are required.");

  await withTenantContext(schoolId, async (tx) => {
    await tx
      .insert(dormAllocations)
      .values({ schoolId, dormId, studentId, bedNumber })
      .onConflictDoUpdate({
        target: [dormAllocations.schoolId, dormAllocations.studentId],
        set: { dormId, bedNumber, updatedAt: new Date() },
      });
  });
  revalidatePath(`/s/${slug}/boarding`);
}

export async function issueExeatAction(slug: string, schoolId: string, formData: FormData) {
  const studentId = String(formData.get("studentId") || "").trim();
  const reason = String(formData.get("reason") || "").trim();
  const pickedBy = String(formData.get("pickedBy") || "").trim();
  const expectedReturnAt = String(formData.get("expectedReturnAt") || "").trim();
  if (!studentId || !reason || !pickedBy || !expectedReturnAt) {
    throw new Error("All Exeat Pass fields are required.");
  }

  const passCode = `EX-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;

  await withTenantContext(schoolId, async (tx) => {
    await tx.insert(exeatPasses).values({
      schoolId,
      studentId,
      passCode,
      reason,
      pickedBy,
      expectedReturnAt: new Date(expectedReturnAt),
      status: "ACTIVE_OUT",
    });

    await syncLearnerAttendanceStatus(tx, schoolId, studentId, "EXCUSED_EXEAT", `Exeat ${passCode}: ${reason}`);

    await tx.insert(auditLogs).values({
      schoolId,
      action: "EXEAT_ISSUED",
      targetEntity: "exeat_passes",
      metadata: { passCode, studentId, pickedBy },
    });
  });

  revalidatePath(`/s/${slug}/boarding`);
  revalidatePath(`/s/${slug}/attendance`);
}

export async function returnExeatAction(slug: string, schoolId: string, passId: string) {
  await withTenantContext(schoolId, async (tx) => {
    await tx
      .update(exeatPasses)
      .set({ status: "RETURNED", returnedAt: new Date() })
      .where(and(eq(exeatPasses.id, passId)));
  });
  revalidatePath(`/s/${slug}/boarding`);
}

export async function admitSickbayAction(slug: string, schoolId: string, formData: FormData) {
  const studentId = String(formData.get("studentId") || "").trim();
  const complaint = String(formData.get("complaint") || "").trim();
  const treatmentNotes = String(formData.get("treatmentNotes") || "").trim() || null;
  const status = String(formData.get("status") || "IN_SICKBAY") as "IN_SICKBAY" | "REFERRED_HOSPITAL";
  if (!studentId || !complaint) throw new Error("Learner and complaint are required.");

  await withTenantContext(schoolId, async (tx) => {
    await tx.insert(sickbayVisits).values({
      schoolId,
      studentId,
      complaint,
      treatmentNotes,
      status,
    });

    await syncLearnerAttendanceStatus(tx, schoolId, studentId, "SICKBAY", `Sickbay: ${complaint}`);
  });

  revalidatePath(`/s/${slug}/boarding`);
  revalidatePath(`/s/${slug}/attendance`);
}

export async function dischargeSickbayAction(slug: string, schoolId: string, visitId: string) {
  await withTenantContext(schoolId, async (tx) => {
    await tx
      .update(sickbayVisits)
      .set({ status: "DISCHARGED", dischargedAt: new Date() })
      .where(eq(sickbayVisits.id, visitId));
  });
  revalidatePath(`/s/${slug}/boarding`);
}
