import crypto from "crypto";

const rateMap = new Map<string, { count: number; resetAt: number }>();

export function assertRateLimit(key: string, maxAttempts = 5, windowMs = 15 * 60 * 1000) {
  const now = Date.now();
  const entry = rateMap.get(key);
  if (!entry || entry.resetAt < now) {
    rateMap.set(key, { count: 1, resetAt: now + windowMs });
    return;
  }
  if (entry.count >= maxAttempts) {
    const mins = Math.ceil((entry.resetAt - now) / 60000);
    throw new Error(`Too many attempts. For security, try again in ${mins} minute(s).`);
  }
  entry.count += 1;
}

export function assertStrongPassword(password: string) {
  if (password.length < 8) {
    throw new Error("Password must be at least 8 characters long.");
  }
  if (!/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/\d/.test(password)) {
    throw new Error("Password must include uppercase, lowercase, and at least one number.");
  }
}

export function generateSixDigitOtp(): { code: string; codeHash: string } {
  const code = String(crypto.randomInt(100000, 999999));
  const codeHash = crypto.createHash("sha256").update(code).digest("hex");
  return { code, codeHash };
}

export function hashOtp(code: string): string {
  return crypto.createHash("sha256").update(code.trim()).digest("hex");
}
