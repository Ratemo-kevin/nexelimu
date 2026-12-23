import fs from "fs/promises";
import path from "path";
import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";

export async function uploadSchoolDocument(schoolSlug: string, file: File): Promise<string> {
  const bytes = Buffer.from(await file.arrayBuffer());
  const safeName = `${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
  const bucket = process.env.AWS_S3_BUCKET_NAME;

  if (bucket && process.env.AWS_ACCESS_KEY_ID && process.env.AWS_SECRET_ACCESS_KEY) {
    const s3 = new S3Client({
      region: process.env.AWS_REGION || "auto",
      endpoint: process.env.AWS_ENDPOINT_URL_S3,
      credentials: {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID,
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
      },
      forcePathStyle: true,
    });
    const key = `${schoolSlug}/circulars/${safeName}`;
    await s3.send(new PutObjectCommand({ Bucket: bucket, Key: key, Body: bytes, ContentType: file.type }));
    return `${process.env.AWS_ENDPOINT_URL_S3}/${bucket}/${key}`;
  }

  const dir = path.join(process.cwd(), "public", "uploads", schoolSlug);
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(path.join(dir, safeName), bytes);
  return `/uploads/${schoolSlug}/${safeName}`;
}
