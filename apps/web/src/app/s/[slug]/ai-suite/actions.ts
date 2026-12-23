"use server";

import { revalidatePath } from "next/cache";
import {
  withTenantContext,
  exams,
  examMarks,
  subjects,
  students,
  reportCards,
  auditLogs,
  eq,
  and,
} from "@nexelimu/db";
import { generateSmartReportRemark, extractMarksheetFromImage } from "@/lib/ai";
import { gradeKenyanScore } from "@/lib/grading";

export async function generateAiRemarksForExamAction(slug: string, schoolId: string, examId: string) {
  await withTenantContext(schoolId, async (tx) => {
    const [exam] = await tx.select().from(exams).where(eq(exams.id, examId));
    if (!exam) return;

    const allStudents = await tx.select().from(students);
    const allSubjects = await tx.select().from(subjects);
    const marks = await tx.select().from(examMarks).where(eq(examMarks.examId, examId));
    const reports = await tx.select().from(reportCards).where(eq(reportCards.examId, examId));

    const stMap = new Map(allStudents.map((s) => [s.id, s]));
    const subMap = new Map(allSubjects.map((s) => [s.id, s.name]));

    for (const rep of reports) {
      const st = stMap.get(rep.studentId);
      const stMarks = marks.filter((m) => m.studentId === rep.studentId).sort((a, b) => b.score - a.score);
      if (!st || stMarks.length === 0) continue;

      const topSubject = subMap.get(stMarks[0].subjectId) || "Core Subjects";
      const weakSubject = subMap.get(stMarks[stMarks.length - 1].subjectId) || "Electives";
      const aiRemark = await generateSmartReportRemark({
        studentName: `${st.firstName} ${st.lastName}`,
        curriculum: exam.curriculum,
        meanScore: Number(rep.meanScore),
        topSubject,
        weakSubject,
        pathway: rep.recommendedPathway,
      });

      await tx.update(reportCards).set({ principalRemark: aiRemark }).where(eq(reportCards.id, rep.id));
    }

    await tx.insert(auditLogs).values({
      schoolId,
      action: "AI_REPORT_REMARKS_GENERATED",
      targetEntity: "report_cards",
      targetId: examId,
      metadata: { updatedReports: reports.length },
    });
  });

  revalidatePath(`/s/${slug}/ai-suite`);
  revalidatePath(`/s/${slug}/academics`);
}

export async function scanMarksheetOcrAction(slug: string, schoolId: string, formData: FormData) {
  const examId = String(formData.get("examId") || "").trim();
  const subjectId = String(formData.get("subjectId") || "").trim();
  const file = formData.get("sheetImage") as File | null;

  if (!examId || !subjectId || !file || file.size === 0) {
    throw new Error("Select Exam, Subject, and upload a marksheet image.");
  }

  const base64 = Buffer.from(await file.arrayBuffer()).toString("base64");
  const extracted = await extractMarksheetFromImage(base64, file.type || "image/jpeg");

  let importedCount = 0;
  await withTenantContext(schoolId, async (tx) => {
    const allStudents = await tx.select().from(students);
    const byAdm = new Map(allStudents.map((s) => [s.admissionNumber.toUpperCase(), s]));

    for (const row of extracted) {
      const st = byAdm.get(row.admissionNumber.toUpperCase());
      if (!st) continue;
      const g = gradeKenyanScore(row.score);
      await tx
        .insert(examMarks)
        .values({
          schoolId,
          examId,
          studentId: st.id,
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
      importedCount++;
    }

    await tx.insert(auditLogs).values({
      schoolId,
      action: "OCR_MARKSHEET_IMPORTED",
      targetEntity: "exam_marks",
      targetId: examId,
      metadata: { subjectId, extractedRows: extracted.length, importedCount },
    });
  });

  revalidatePath(`/s/${slug}/ai-suite`);
  revalidatePath(`/s/${slug}/academics`);
}
