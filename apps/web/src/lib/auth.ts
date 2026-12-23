import crypto from "crypto";
import { cookies } from "next/headers";

const COOKIE_NAME = "nexelimu_session";

function getSecret(): string {
  const raw = process.env.NEON_REALTIME_SECRET || process.env.NEXELIMU_MASTER_ENCRYPTION_KEY || "nexelimu-production-auth-secret-key-2026"; return raw.length >= 32 ? raw : raw.padEnd(32, "0");
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.pbkdf2Sync(password, salt, 100000, 32, "sha256").toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const derived = crypto.pbkdf2Sync(password, salt, 100000, 32, "sha256").toString("hex");
  return crypto.timingSafeEqual(Buffer.from(hash, "hex"), Buffer.from(derived, "hex"));
}

export interface SessionPayload {
  userId: string;
  schoolSlug: string;
  role: string;
  fullName: string;
  email: string;
}

export async function createSessionCookie(payload: SessionPayload) {
  const json = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = crypto.createHmac("sha256", getSecret()).update(json).digest("base64url");
  const store = await cookies();
  store.set(COOKIE_NAME, `${json}.${sig}`, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
}

export async function getSession(): Promise<SessionPayload | null> {
  const store = await cookies();
  const raw = store.get(COOKIE_NAME)?.value;
  if (!raw) return null;
  const [json, sig] = raw.split(".");
  if (!json || !sig) return null;
  const expected = crypto.createHmac("sha256", getSecret()).update(json).digest("base64url");
  if (sig !== expected) return null;
  try {
    return JSON.parse(Buffer.from(json, "base64url").toString("utf8")) as SessionPayload;
  } catch {
    return null;
  }
}

export async function clearSessionCookie() {
  const store = await cookies();
  store.delete(COOKIE_NAME);
}

import { createNeonAuth } from "@neondatabase/auth/next/server";
export const auth = createNeonAuth({
  baseUrl: process.env.NEON_AUTH_BASE_URL || "https://neon.tech",
  cookies: { secret: (process.env.NEON_AUTH_COOKIE_SECRET && process.env.NEON_AUTH_COOKIE_SECRET.length >= 32) ? process.env.NEON_AUTH_COOKIE_SECRET : getSecret() },
});
