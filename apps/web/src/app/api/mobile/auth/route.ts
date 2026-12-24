import { NextResponse } from "next/server";
import { withSuperAdminContext, appUsers, schools, students, eq, and } from "@nexelimu/db";
import { verifyPassword, hashPassword } from "@/lib/auth";
import { assertRateLimit, assertStrongPassword } from "@/lib/security";
import { sendNexelimuEmail } from "@/lib/email";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const action = String(body.action || "LOGIN");

    if (action === "LOGIN") {
      const email = String(body.email || "").trim().toLowerCase();
      const password = String(body.password || "");
      assertRateLimit(`mob_login_${email}`, 6);

      const result = await withSuperAdminContext(async (tx) => {
        const [user] = await tx.select().from(appUsers).where(eq(appUsers.email, email));
        if (!user || !verifyPassword(password, user.passwordHash)) {
          return { error: "Invalid email or password." };
        }
        if (!user.schoolId) return { error: "Account is not linked to a school." };

        const [school] = await tx.select().from(schools).where(eq(schools.id, user.schoolId));
        if (!school || school.status !== "ACTIVE") {
          return { error: "Your school is awaiting approval or is suspended." };
        }
        if (!user.isApproved) {
          return { error: `Your account is awaiting approval from ${school.name}'s ICT Admin.` };
        }

        let studentProfile = null;
        if (user.studentId) {
          const [st] = await tx.select().from(students).where(eq(students.id, user.studentId));
          studentProfile = st || null;
        }

        return {
          user: {
            id: user.id,
            fullName: user.fullName,
            email: user.email,
            role: user.role,
            schoolId: school.id,
            schoolSlug: school.slug,
            schoolName: school.name,
            studentProfile,
          },
        };
      });

      if ("error" in result) return NextResponse.json({ error: result.error }, { status: 401 });
      return NextResponse.json(result);
    }

    if (action === "REGISTER_MEMBER") {
      const schoolCode = String(body.schoolCode || "").trim().toLowerCase();
      const role = body.role === "TEACHER" ? "TEACHER" : "STUDENT";
      const fullName = String(body.fullName || "").trim();
      const email = String(body.email || "").trim().toLowerCase();
      const admissionNumber = String(body.admissionNumber || "").trim().toUpperCase();
      const password = String(body.password || "");

      assertRateLimit(`mob_reg_${email}`, 5);
      if (!schoolCode || !fullName || !email) {
        return NextResponse.json({ error: "School Code, Full Name, and Email are required." }, { status: 400 });
      }
      assertStrongPassword(password);

      const regRes = await withSuperAdminContext(async (tx) => {
        const [school] = await tx.select().from(schools).where(eq(schools.slug, schoolCode));
        if (!school || school.status !== "ACTIVE") {
          return { error: "Invalid or inactive School Code." };
        }

        let linkedStudentId: string | null = null;
        if (role === "STUDENT" && admissionNumber) {
          const [st] = await tx
            .select()
            .from(students)
            .where(and(eq(students.schoolId, school.id), eq(students.admissionNumber, admissionNumber)));
          if (st) linkedStudentId = st.id;
        }

        await tx.insert(appUsers).values({
          schoolId: school.id,
          studentId: linkedStudentId,
          role,
          fullName,
          email,
          passwordHash: hashPassword(password),
          isApproved: false,
        });

        await sendNexelimuEmail({
          schoolId: school.id,
          toEmail: email,
          subject: `Registration Submitted — ${school.name}`,
          bodyText: `Hello ${fullName},\n\nYour ${role} registration for ${school.name} has been submitted to your school's ICT Admin for approval.`,
        });

        return { ok: true, message: `Submitted! Once ${school.name}'s ICT Admin approves your account, sign in below.` };
      });

      if ("error" in regRes) return NextResponse.json({ error: regRes.error }, { status: 400 });
      return NextResponse.json(regRes);
    }

    return NextResponse.json({ error: "Unsupported action" }, { status: 400 });
  } catch (err: unknown) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Server error" }, { status: 400 });
  }
}
