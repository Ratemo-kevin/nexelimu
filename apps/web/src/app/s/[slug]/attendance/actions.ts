"use server";

import { revalidatePath } from "next/cache";
import {
  withTenantContext,
  attendanceSessions,
  attendanceRecords,
  auditLogs,
  eq,
  and,
  sql,
} from "@nexelimu/db";

export type AttendanceEntryInput = {
  studentId: string;
  status: "PRESENT" | "ABSENT" | "LATE" | "EXCUSED_EXEAT" | "SICKBAY";
  note?: string;
  clientUpdatedAt?: string;
};

export async function submitRollCallAction(input: {
  slug: string;
  schoolId: string;
  streamId: string;
  attendanceDate: string;
  sessionType: "MORNING" | "AFTERNOON" | "EVENING_PREP";
  clientSyncId: string;
  entries: AttendanceEntryInput[];
}) {
  const { slug, schoolId, streamId, attendanceDate, sessionType, clientSyncId, entries } = input;
  if (!streamId || !attendanceDate) throw new Error("Stream and Date are required.");

  await withTenantContext(schoolId, async (tx) => {
    // 1. Upsert session idempotently (supports offline mobile retry without duplicates)
    const [session] = await tx
      .insert(attendanceSessions)
      .values({
        schoolId,
        streamId,
        attendanceDate,
        sessionType,
        clientSyncId,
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

    // 2. Upsert each learner's attendance status with timestamp conflict guard
    for (const entry of entries) {
      const incomingTs = entry.clientUpdatedAt ? new Date(entry.clientUpdatedAt) : new Date();
      await tx
        .insert(attendanceRecords)
        .values({
          schoolId,
          sessionId: session.id,
          studentId: entry.studentId,
          status: entry.status,
          note: entry.note?.trim() || null,
          clientUpdatedAt: incomingTs,
        })
        .onConflictDoUpdate({
          target: [attendanceRecords.sessionId, attendanceRecords.studentId],
          set: {
            status: sql`CASE WHEN ${attendanceRecords.clientUpdatedAt} <= ${incomingTs.toISOString()}::timestamptz THEN ${entry.status}::attendance_status ELSE ${attendanceRecords.status} END`,
            note: sql`CASE WHEN ${attendanceRecords.clientUpdatedAt} <= ${incomingTs.toISOString()}::timestamptz THEN ${entry.note?.trim() || null} ELSE ${attendanceRecords.note} END`,
            clientUpdatedAt: sql`GREATEST(${attendanceRecords.clientUpdatedAt}, ${incomingTs.toISOString()}::timestamptz)`,
            updatedAt: new Date(),
          },
        });
    }

    const absentCount = entries.filter((e) => e.status === "ABSENT").length;
    await tx.insert(auditLogs).values({
      schoolId,
      action: "ROLL_CALL_SUBMITTED",
      targetEntity: "attendance_sessions",
      targetId: session.id,
      metadata: { streamId, attendanceDate, sessionType, total: entries.length, absentCount },
    });
  });

  revalidatePath(`/s/${slug}/attendance`);
}
