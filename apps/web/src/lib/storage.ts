export async function uploadSchoolDocument(_schoolId: string, file: File): Promise<string> {
  const bytes = Buffer.from(await file.arrayBuffer());
  if (bytes.byteLength > 3.5 * 1024 * 1024) throw new Error("File must be under 3.5 MB.");
  return `data:${file.type || "application/octet-stream"};base64,${bytes.toString("base64")}`;
}
