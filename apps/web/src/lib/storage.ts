export async function uploadSchoolDocument(_schoolId: string, file: File): Promise<string> {
  const bytes = Buffer.from(await file.arrayBuffer());
  if (bytes.byteLength > 4 * 1024 * 1024) {
    throw new Error("File must be under 4 MB.");
  }
  const mime = file.type || "application/octet-stream";
  return `data:${mime};base64,${bytes.toString("base64")}`;
}
