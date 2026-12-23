"use server";

import crypto from "crypto";
import { revalidatePath } from "next/cache";
import {
  withTenantContext,
  subjects,
  exams,
  examMarks,
  students,
  reportCards,
  auditLogs,
  eq,
  and,
} from "@nexelimu/db";
import { gradeKenyanScore } from "@/lib/grading";

export async function createSubjectAction(slug: string, schoolId: string, formData: FormData) {
  const code = String(formData.get("code") || "").trim().toUpperCase();
  const name = String(formData.get("name") || "").trim();
  const curriculum = String(formData.get("curriculum") || "CBC") as "CBC" | "8_4_4";
  const pathwayCategory = String(formData.get("pathwayCategory") || "UNASSIGNED") as

    | "UNASSIGNED" | "STEM" | "SOCIAL_SCIENCES" | "ARTS_SPORTS";

  if (!code || !name) throw new Error("Subject Code and Name are required.");

  await withTenantContext(schoolId, async (tx) => {
    await tx.insert(subjects).values({ schoolId, code, name, curriculum, pathwayCategory });
    await tx.insert(auditLogs).values({
      schoolId,
      action: "SUBJECT_CREATED",
      targetEntity: "subjects",
      metadata: { code, name, curriculum },
    });
  });
  revalidatePath(`/s/${slug}/academics`);
}

export async function createExamAction(slug: string, schoolId: string, formData: FormData) {
  const name = String(formData.get("name") || "").trim();
  const term = String(formData.get("term") || "Term 1").trim();
  const curriculum = String(formData.get("curriculum") || "CBC") as "CBC" | "8_4_4";

  if (!name) throw new Error("Exam Name is required.");

  await withTenantContext(schoolId, async (tx) => {
    await tx.insert(exams).values({ schoolId, name, term, curriculum, status: "DRAFT" });
    await tx.insert(auditLogs).values({
      schoolId,
      action: "EXAM_CREATED",
      targetEntity: "exams",
      metadata: { name, term, curriculum },
    });
  });
  revalidatePath(`/s/${slug}/academics`);
}

export async function saveMarkAction(
  slug: string,
  schoolId: string,
  examId: string,
  studentId: string,
  subjectId: string,
  rawScore: number
) {
  const g = gradeKenyanScore(rawScore);
  await withTenantContext(schoolId, async (tx) => {
    const [exam] = await tx.select().from(exams).where(eq(exams.id, examId));
    if (!exam || exam.status === "PRINCIPAL_PUBLISHED") {
      throw new Error("Cannot edit marks after Principal publication.");
    }
    await tx
      .insert(examMarks)
      .values({
        schoolId,
        examId,
        studentId,
        subjectId,
        score: g.score,
        cbcRubric: g.cbcRubric,
        kcseGrade: g.kcseGrade,
        kcsePoints: g.kcsePoints,
        remark: g.remark,
      })
      .onConflictDoUpdate({
        target: [examMarks.examId, examMarks.studentId, examMarks.subjectId],
        set: {
          score: g.score,
          cbcRubric: g.cbcRubric,
          kcseGrade: g.kcseGrade,
          kcsePoints: g.kcsePoints,
          remark: g.remark,
          updatedAt: new Date(),
        },
      });
  });
  revalidatePath(`/s/${slug}/academics`);
}

export async function verifyExamAction(slug: string, schoolId: string, examId: string) {
  await withTenantContext(schoolId, async (tx) => {
    await tx.update(exams).set({ status: "DEAN_VERIFIED" }).where(eq(exams.id, examId));
    await tx.insert(auditLogs).values({
      schoolId,
      action: "EXAM_DEAN_VERIFIED",
      targetEntity: "exams",
      targetId: examId,
    });
  });
  revalidatePath(`/s/${slug}/academics`);
}

export async function publishExamReportsAction(slug: string, schoolId: string, examId: string) {
  await withTenantContext(schoolId, async (tx) => {
    const [exam] = await tx.select().from(exams).where(eq(exams.id, examId));
    if (!exam) return;
    const allStudents = await tx.select().from(students).where(eq(students.isActive, true));
    const allMarks = await tx.select().from(examMarks).where(eq(examMarks.examId, examId));
    const allSubjects = await tx.select().from(subjects);
    const subjPathway = new Map(allSubjects.map((s) => [s.id, s.pathwayCategory]));

    const summaries = allStudents
      .map((st) => {
        const marks = allMarks.filter((m) => m.studentId === st.id);
        if (marks.length === 0) return null;
        const total = marks.reduce((sum, m) => sum + m.score, 0);
        const mean = total / marks.length;
        const graded = gradeKenyanScore(mean);

        // Compute best Senior School pathway from subject averages
        const pathwayScores: Record<string, number[]> = { STEM: [], SOCIAL_SCIENCES: [], ARTS_SPORTS: [] };
        marks.forEach((m) => {
          const cat = subjPathway.get(m.subjectId);
          if (cat && cat !== "UNASSIGNED") pathwayScores[cat].push(m.score);
        });
        let bestPathway: "UNASSIGNED" | "STEM" | "SOCIAL_SCIENCES" | "ARTS_SPORTS" = st.seniorPathway;
        let topAvg = -1;
        (["STEM", "SOCIAL_SCIENCES", "ARTS_SPORTS"] as const).forEach((p) => {
          if (pathwayScores[p].length > 0) {
            const avg = pathwayScores[p].reduce((a, b) => a + b, 0) / pathwayScores[p].length;
            if (avg > topAvg) { topAvg = avg; bestPathway = p; }
          }
        });

        return { student: st, total, mean, graded, bestPathway };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)
      .sort((a, b) => b.total - a.total);

    for (let i = 0; i < summaries.length; i++) {
      const item = summaries[i];
      const code = `NX-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
      const meanGradeOrRubric =
        exam.curriculum === "CBC" ? item.graded.cbcRubric : `${item.graded.kcseGrade} (${item.graded.kcsePoints} pts)`;

      await tx
        .insert(reportCards)
        .values({
          schoolId,
          examId,
          studentId: item.student.id,
          verificationCode: code,
          totalMarks: item.total,
          meanScore: item.mean.toFixed(1),
          meanGradeOrRubric,
          recommendedPathway: item.bestPathway,
          streamPosition: i + 1,
          streamTotal: summaries.length,
          principalRemark: item.graded.remark,
        })
        .onConflictDoUpdate({
          target: [reportCards.examId, reportCards.studentId],
          set: {
            totalMarks: item.total,
            meanScore: item.mean.toFixed(1),
            meanGradeOrRubric,
            recommendedPathway: item.bestPathway,
            streamPosition: i + 1,
            streamTotal: summaries.length,
            principalRemark: item.graded.remark,
            publishedAt: new Date(),
          },
        });
    }

    await tx
      .update(exams)
      .set({ status: "PRINCIPAL_PUBLISHED", publishedAt: new Date() })
      .where(and(eq(exams.id, examId)));

    await tx.insert(auditLogs).values({
      schoolId,
      action: "REPORT_CARDS_PUBLISHED",
      targetEntity: "exams",
      targetId: examId,
      metadata: { publishedCount: summaries.length },
    });
  });

  revalidatePath(`/s/${slug}/academics`);
}

export async function unpublishExamAction(slug: string, schoolId: string, examId: string) {
  await withTenantContext(schoolId, async (tx) => {
    await tx
      .update(exams)
      .set({ status: "DRAFT", publishedAt: null })
      .where(eq(exams.id, examId));

    await tx.insert(auditLogs).values({
      schoolId,
      action: "EXAM_UNPUBLISHED_FOR_EDIT",
      targetEntity: "exams",
      targetId: examId,
    });
  });

  revalidatePath(`/s/${slug}/academics`);
}
