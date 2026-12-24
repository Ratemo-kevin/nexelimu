import Link from "next/link";
import { notFound } from "next/navigation";
import { withSuperAdminContext, withTenantContext, schools, streams, students, eq } from "@nexelimu/db";
import { ClassListBuilder } from "./ClassListBuilder";

export const dynamic = "force-dynamic";

export default async function ClassListsPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [school] = await withSuperAdminContext((tx) => tx.select().from(schools).where(eq(schools.slug, slug)));
  if (!school) notFound();

  const { schoolStreams, schoolStudents } = await withTenantContext(school.id, async (tx) => {
    const schoolStreams = await tx.select().from(streams).orderBy(streams.gradeLevel, streams.streamName);
    const schoolStudents = await tx.select().from(students).where(eq(students.schoolId, school.id)).orderBy(students.admissionNumber);
    return { schoolStreams, schoolStudents };
  });

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 p-6 md:p-10 print:bg-white print:p-0">
      <div className="max-w-7xl mx-auto space-y-6">
        <header className="border-b border-slate-800 pb-4 print:hidden">
          <Link href={`/s/${slug}`} className="text-xs text-slate-400 hover:text-white">
            ← Back to {school.name} Registry
          </Link>
          <h1 className="text-3xl font-bold mt-1">Custom Class List Builder &amp; Exports</h1>
          <p className="text-slate-400 text-sm">
            Split-screen A4 Marksheet Generator, Excel (.xlsx), and Official KEMIS Bulk CSV
          </p>
        </header>
        <ClassListBuilder
          schoolName={school.name}
          county={school.county}
          knecCode={school.knecCentreCode}
          streams={schoolStreams}
          students={schoolStudents}
        />
      </div>
    </main>
  );
}
