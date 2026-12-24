"use server";

import { revalidatePath } from "next/cache";
import {
  withSuperAdminContext,
  and, withTenantContext,
  schools,
  streams,
  students,
  studentGuardians,
  auditLogs,
  eq,
  sql,
} from "@nexelimu/db";

function validateKemisRecord(input: {
  kemisUli: string | null;
  birthCertEntryNo: string | null;
  bnyrOrAlienId: string | null;
}) {
  const { kemisUli, birthCertEntryNo, bnyrOrAlienId } = input;

  if (!birthCertEntryNo && !bnyrOrAlienId) {
    return {
      kemisStatus: "INVALID" as const,
      kemisValidationError: "Missing Birth Certificate Entry No. or BNYR/Alien ID",
    };
  }
  if (birthCertEntryNo && /^\d{6,7}$/.test(birthCertEntryNo)) {
    return {
      kemisStatus: "INVALID" as const,
      kemisValidationError: "Looks like a 6-7 digit Serial No. Enter the 10-digit Entry No.",
    };
  }
  if (!kemisUli) {
    return {
      kemisStatus: "PENDING_ULI" as const,
      kemisValidationError: "Awaiting KEMIS ULI/UPI allocation",
    };
  }
  return { kemisStatus: "VALID" as const, kemisValidationError: null };
}

export async function createStreamAction(slug: string, schoolId: string, formData: FormData) {
  const gradeLevel = String(formData.get("gradeLevel") || "").trim();
  const streamName = String(formData.get("streamName") || "").trim();
  const curriculum = String(formData.get("curriculum") || "CBC") as "CBC" | "8_4_4";

  if (!gradeLevel || !streamName) throw new Error("Grade/Form and Stream Name are required.");

  await withTenantContext(schoolId, async (tx) => {
    const [created] = await tx
      .insert(streams)
      .values({ schoolId, gradeLevel, streamName, curriculum })
      .returning();

    await tx.insert(auditLogs).values({
      schoolId,
      action: "STREAM_CREATED",
      targetEntity: "streams",
      targetId: created.id,
      metadata: { gradeLevel, streamName, curriculum },
    });
  });

  revalidatePath(`/s/${slug}`);
}

export async function admitStudentAction(slug: string, schoolId: string, formData: FormData) {
  const firstName = String(formData.get("firstName") || "").trim();
  const middleName = String(formData.get("middleName") || "").trim() || null;
  const lastName = String(formData.get("lastName") || "").trim();
  const gender = String(formData.get("gender") || "MALE");
  const streamId = String(formData.get("streamId") || "").trim() || null;
  const boardingType = String(formData.get("boardingType") || "DAY") as "DAY" | "BOARDING";
  const kemisUli = String(formData.get("kemisUli") || "").trim().toUpperCase() || null;
  const birthCertEntryNo = String(formData.get("birthCertEntryNo") || "").trim() || null;
  const bnyrOrAlienId = String(formData.get("bnyrOrAlienId") || "").trim() || null;
  const knecAssessmentNo = String(formData.get("knecAssessmentNo") || "").trim().toUpperCase() || null;
  const seniorPathway = String(formData.get("seniorPathway") || "UNASSIGNED") as
    | "UNASSIGNED"
    | "STEM"
    | "SOCIAL_SCIENCES"
    | "ARTS_SPORTS";
  const guardianName = String(formData.get("guardianName") || "").trim();
  const guardianPhone = String(formData.get("guardianPhone") || "").trim();

  if (!firstName || !lastName) throw new Error("First Name and Last Name are required.");

  const { kemisStatus, kemisValidationError } = validateKemisRecord({
    kemisUli,
    birthCertEntryNo,
    bnyrOrAlienId,
  });

  const [schoolRow] = await withSuperAdminContext(async (tx) =>
    tx
      .update(schools)
      .set({ nextAdmissionSeq: sql`${schools.nextAdmissionSeq} + 1` })
      .where(eq(schools.id, schoolId))
      .returning({ seq: schools.nextAdmissionSeq })
  );

  const admissionNumber = `ADM-${schoolRow.seq - 1}`;

  await withTenantContext(schoolId, async (tx) => {
    const [student] = await tx
      .insert(students)
      .values({
        schoolId,
        streamId,
        admissionNumber,
        firstName,
        middleName,
        lastName,
        gender,
        boardingType,
        kemisUli,
        birthCertEntryNo,
        bnyrOrAlienId,
        knecAssessmentNo,
        seniorPathway,
        kemisStatus,
        kemisValidationError,
      })
      .returning();

    if (guardianName && guardianPhone) {
      await tx.insert(studentGuardians).values({
        schoolId,
        studentId: student.id,
        fullName: guardianName,
        phoneNumber: guardianPhone,
      });
    }

    await tx.insert(auditLogs).values({
      schoolId,
      action: "LEARNER_ADMITTED",
      targetEntity: "students",
      targetId: student.id,
      metadata: { admissionNumber, name: `${firstName} ${lastName}`, kemisStatus },
    });
  });

  revalidatePath(`/s/${slug}`);
}

export async function updateStreamAction(
  slug: string,
  schoolId: string,
  streamId: string,
  formData: FormData
) {
  const gradeLevel = String(formData.get("gradeLevel") || "").trim();
  const streamName = String(formData.get("streamName") || "").trim();
  const curriculum = String(formData.get("curriculum") || "CBC") as "CBC" | "8_4_4";

  if (!gradeLevel || !streamName) throw new Error("Grade/Form and Stream Name are required.");

  await withTenantContext(schoolId, async (tx) => {
    await tx
      .update(streams)
      .set({ gradeLevel, streamName, curriculum })
      .where(eq(streams.id, streamId));

    await tx.insert(auditLogs).values({
      schoolId,
      action: "STREAM_UPDATED",
      targetEntity: "streams",
      targetId: streamId,
      metadata: { gradeLevel, streamName, curriculum },
    });
  });

  revalidatePath(`/s/${slug}`);
}

export async function deleteStreamAction(slug: string, schoolId: string, streamId: string) {
  await withTenantContext(schoolId, async (tx) => {
    await tx.delete(streams).where(eq(streams.id, streamId));
    await tx.insert(auditLogs).values({
      schoolId,
      action: "STREAM_DELETED",
      targetEntity: "streams",
      targetId: streamId,
    });
  });

  revalidatePath(`/s/${slug}`);
}

export async function updateStudentAction(
  slug: string,
  schoolId: string,
  studentId: string,
  formData: FormData
) {
  const firstName = String(formData.get("firstName") || "").trim();
  const middleName = String(formData.get("middleName") || "").trim() || null;
  const lastName = String(formData.get("lastName") || "").trim();
  const streamId = String(formData.get("streamId") || "").trim() || null;
  const boardingType = String(formData.get("boardingType") || "BOARDING") as "DAY" | "BOARDING";
  const kemisUli = String(formData.get("kemisUli") || "").trim().toUpperCase() || null;
  const birthCertEntryNo = String(formData.get("birthCertEntryNo") || "").trim() || null;
  const bnyrOrAlienId = String(formData.get("bnyrOrAlienId") || "").trim() || null;
  const knecAssessmentNo = String(formData.get("knecAssessmentNo") || "").trim().toUpperCase() || null;
  const seniorPathway = String(formData.get("seniorPathway") || "UNASSIGNED") as
    | "UNASSIGNED"
    | "STEM"
    | "SOCIAL_SCIENCES"
    | "ARTS_SPORTS";

  if (!firstName || !lastName) throw new Error("First Name and Surname are required.");

  const { kemisStatus, kemisValidationError } = validateKemisRecord({
    kemisUli,
    birthCertEntryNo,
    bnyrOrAlienId,
  });

  await withTenantContext(schoolId, async (tx) => {
    await tx
      .update(students)
      .set({
        firstName,
        middleName,
        lastName,
        streamId,
        boardingType,
        kemisUli,
        birthCertEntryNo,
        bnyrOrAlienId,
        knecAssessmentNo,
        seniorPathway,
        kemisStatus,
        kemisValidationError,
        updatedAt: new Date(),
      })
      .where(eq(students.id, studentId));

    await tx.insert(auditLogs).values({
      schoolId,
      action: "LEARNER_UPDATED",
      targetEntity: "students",
      targetId: studentId,
      metadata: { name: `${firstName} ${lastName}`, kemisStatus },
    });
  });

  revalidatePath(`/s/${slug}`);
}

export async function updateStudentRecordAction(slug: string, schoolId: string, formData: FormData) {
  const studentId = String(formData.get("studentId") || "").trim();
  const admissionNumber = String(formData.get("admissionNumber") || "").trim().toUpperCase();
  const firstName = String(formData.get("firstName") || "").trim();
  const lastName = String(formData.get("lastName") || "").trim();
  const kemisUli = String(formData.get("kemisUli") || "").trim().toUpperCase() || null;
  if (!studentId || !firstName || !lastName) return;

  await withTenantContext(schoolId, async (tx) => {
    await tx
      .update(students)
      .set({ admissionNumber, firstName, lastName, kemisUli, updatedAt: new Date() })
      .where(and(eq(students.id, studentId), eq(students.schoolId, schoolId)));
    await tx.insert(auditLogs).values({
      schoolId,
      action: "STUDENT_RECORD_EDITED",
      targetEntity: "students",
      targetId: studentId,
      metadata: { admissionNumber, firstName, lastName },
    });
  });

  revalidatePath(`/s/${slug}`);
  revalidatePath(`/s/${slug}/class-lists`);
}

export async function deleteStudentRecordAction(slug: string, schoolId: string, studentId: string) {
  if (!studentId) return;
  await withTenantContext(schoolId, async (tx) => {
    await tx.delete(students).where(and(eq(students.id, studentId), eq(students.schoolId, schoolId)));
    await tx.insert(auditLogs).values({
      schoolId,
      action: "STUDENT_RECORD_DELETED",
      targetEntity: "students",
      targetId: studentId,
    });
  });

  revalidatePath(`/s/${slug}`);
  revalidatePath(`/s/${slug}/class-lists`);
}
