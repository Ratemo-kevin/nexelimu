import crypto from "crypto";

export interface SchoolIntegrations {
  smsProvider?: string; // AFRICASTALKING, ADVANTA, TEXTSMS, CELCOM, SMSLEOPARD, MOBITECH, HOSTPINNACLE
  smsUsername?: string;
  smsApiKey?: string;
  smsApiSecret?: string;
  smsApiUrl?: string;
  smsPartnerId?: string;
  smsSenderId?: string;
  whatsappAccessToken?: string;
  whatsappPhoneNumberId?: string;
  mpesaEnvironment?: "sandbox" | "production";
  mpesaShortcode?: string;
  mpesaConsumerKey?: string;
  mpesaConsumerSecret?: string;
  mpesaPasskey?: string;
}

function getMasterKey(): Buffer {
  const raw = process.env.NEXELIMU_MASTER_ENCRYPTION_KEY || process.env.NEON_REALTIME_SECRET || "nexelimu-local-dev-vault-key-32b";
  return crypto.createHash("sha256").update(raw).digest();
}

export function encryptIntegrations(data: SchoolIntegrations): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", getMasterKey(), iv);
  const encrypted = Buffer.concat([cipher.update(JSON.stringify(data), "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("hex")}:${tag.toString("hex")}:${encrypted.toString("hex")}`;
}

export function decryptIntegrations(payload: string | null | undefined): SchoolIntegrations {
  if (!payload) return {};
  try {
    const [ivHex, tagHex, encHex] = payload.split(":");
    const decipher = crypto.createDecipheriv("aes-256-gcm", getMasterKey(), Buffer.from(ivHex, "hex"));
    decipher.setAuthTag(Buffer.from(tagHex, "hex"));
    const dec = Buffer.concat([decipher.update(Buffer.from(encHex, "hex")), decipher.final()]);
    return JSON.parse(dec.toString("utf8"));
  } catch {
    return {};
  }
}
