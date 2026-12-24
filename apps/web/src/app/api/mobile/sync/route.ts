import { NextResponse } from "next/server";
import {
  withSuperAdminContext,
  withTenantContext,
  schools,
  streams,
  students,
  subjects,
  exams,
  schoolCirculars,
  attendanceSessions,
  attendanceRecords,
  examMarks,
  eq,
  desc,
  sql,
} from "@nexelimu/db";
import { gradeKenyanScore } from "@/lib/grading";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const slug = String(searchParams.get("slug") || "").trim().toLowerCase();
  if (!slug) return NextResponse.json({ error: "Missing school slug" }, { status: 400 });

  const [school] = await withSuperAdminContext((tx) =>
    tx.select().from(schools).where(eq(schools.slug, slug))
  );
  if (!school) return NextResponse.json({ error: "School not found" }, { status: 404 });

  const bundle = await withTenantContext(school.id, async (tx) => {
    const schoolStreams = await tx.select().from(streams);
    const schoolStudents = await tx.select().from(students).where(eq(students.isActive, true));
    const schoolSubjects = await tx.select().from(subjects);
    const schoolExams = await tx.select().from(exams).orderBy(desc(exams.createdAt));
    const circulars = await tx.select().from(schoolCirculars).where(eq(schoolCirculars.schoolId, school.id)).orderBy(desc(schoolCirculars.createdAt)).limit(10);
    return { schoolStreams, schoolStudents, schoolSubjects, schoolExams, circulars };
  });

  return NextResponse.json({
    syncedAt: new Date().toISOString(),
    school: { id: school.id, name: school.name, slug: school.slug, county: school.county, modules: school.modules },
    ...bundle,
  });
}

export async function POST(req: Request) {
  const body = await req.json();
  const { schoolId, mutations = [] } = body as {
    schoolId: string;
    mutations: Array<{ id: string; type: "ROLL_CALL" | "EXAM_MARK"; payload: Record<string, unknown> }>;
  };

  if (!schoolId) return NextResponse.json({ error: "Missing schoolId" }, { status: 400 });

  const ackIds: string[] = [];

  await withTenantContext(schoolId, async (tx) => {
    for (const m of mutations) {
      if (m.type === "ROLL_CALL") {
        const { streamId, attendanceDate, sessionType, clientSyncId, entries } = m.payload as {
          streamId: string;
          attendanceDate: string;
          sessionType: "MORNING" | "AFTERNOON" | "EVENING_PREP";
          clientSyncId: string;
          entries: Array<{ studentId: string; status: "PRESENT" | "ABSENT" | "LATE" | "EXCUSED_EXEAT" | "SICKBAY"; clientUpdatedAt: string }>;
        };

        const [session] = await tx
          .insert(attendanceSessions)
          .values({ schoolId, streamId, attendanceDate, sessionType, clientSyncId })
          .onConflictDoUpdate({
            target: [attendanceSessions.schoolId, attendanceSessions.streamId, attendanceSessions.attendanceDate, attendanceSessions.sessionType],
            set: { updatedAt: new Date() },
          })
          .returning();

        for (const e of entries) {
          const ts = new Date(e.clientUpdatedAt || Date.now());
          await tx
            .insert(attendanceRecords)
            .values({ schoolId, sessionId: session.id, studentId: e.studentId, status: e.status, clientUpdatedAt: ts })
            .onConflictDoUpdate({
              target: [attendanceRecords.sessionId, attendanceRecords.studentId],
              set: {
                status: sql`CASE WHEN ${attendanceRecords.clientUpdatedAt} <= ${ts.toISOString()}::timestamptz THEN ${e.status}::attendance_status ELSE ${attendanceRecords.status} END`,
                clientUpdatedAt: sql`GREATEST(${attendanceRecords.clientUpdatedAt}, ${ts.toISOString()}::timestamptz)`,
                updatedAt: new Date(),
              },
            });
        }
        ackIds.push(m.id);
      }

      if (m.type === "EXAM_MARK") {
        const { examId, studentId, subjectId, score } = m.payload as {
          examId: string;
          studentId: string;
          subjectId: string;
          score: number;
        };
        const g = gradeKenyanScore(Number(score));
        await tx
          .insert(examMarks)
          .values({ schoolId, examId, studentId, subjectId, score: g.score, cbcRubric: g.cbcRubric, kcseGrade: g.kcseGrade, kcsePoints: g.kcsePoints, remark: g.remark })
          .onConflictDoUpdate({
            target: [examMarks.examId, examMarks.studentId, examMarks.subjectId],
            set: { score: g.score, cbcRubric: g.cbcRubric, kcseGrade: g.kcseGrade, kcsePoints: g.kcsePoints, remark: g.remark, updatedAt: new Date() },
          });
        ackIds.push(m.id);
      }
    }
  });

  return NextResponse.json({ synced: ackIds.length, ackIds });
}
