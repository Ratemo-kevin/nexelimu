import { SchoolIntegrations } from "./vault";

export type Channel = "SMS" | "WHATSAPP";

export interface DispatchResult {
  providerName: string;
  status: "SENT_VERIFIED" | "FAILED" | "SANDBOX_SIMULATED";
  providerMessageId?: string;
  errorReason?: string;
}

export function normalizeKenyanPhone(raw: string): string | null {
  const cleaned = raw.replace(/[\s\-()]/g, "");
  if (/^\+254(7|1)\d{8}$/.test(cleaned)) return cleaned;
  if (/^254(7|1)\d{8}$/.test(cleaned)) return `+${cleaned}`;
  if (/^0(7|1)\d{8}$/.test(cleaned)) return `+254${cleaned.slice(1)}`;
  return null;
}

export function getProviderReadiness(cfg: SchoolIntegrations = {}) {
  const activeSms = (cfg.smsProvider || process.env.SMS_PROVIDER || "").toUpperCase();
  const smsConfigured = Boolean(
    activeSms && (cfg.smsApiKey || process.env.AFRICASTALKING_API_KEY || process.env.SMS_API_KEY || process.env.SMSLEOPARD_API_KEY || process.env.MOBITECH_API_KEY)
  );
  const whatsappConfigured = Boolean(
    (cfg.whatsappAccessToken && cfg.whatsappPhoneNumberId) || (process.env.WHATSAPP_ACCESS_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID)
  );
  return { smsConfigured, whatsappConfigured, activeSms };
}

export async function dispatchGuardianMessage(
  channel: Channel,
  toPhone: string,
  body: string,
  cfg: SchoolIntegrations = {}
): Promise<DispatchResult> {
  const msisdn = toPhone.replace("+", "");

  if (channel === "WHATSAPP") {
    const waToken = cfg.whatsappAccessToken || process.env.WHATSAPP_ACCESS_TOKEN;
    const waPhoneId = cfg.whatsappPhoneNumberId || process.env.WHATSAPP_PHONE_NUMBER_ID;
    if (!waToken || !waPhoneId) {
      return {
        providerName: "WhatsApp Cloud (Sandbox Unverified)",
        status: "SANDBOX_SIMULATED",
        providerMessageId: `SIM-WA-${Date.now()}`,
        errorReason: "School WhatsApp Token not configured in Super Admin — simulated only",
      };
    }
    try {
      const res = await fetch(`https://facebook.com{waPhoneId}/messages`, {
        method: "POST",
        headers: { Authorization: `Bearer ${waToken}`, "Content-Type": "application/json" },
        body: JSON.stringify({ messaging_product: "whatsapp", to: msisdn, type: "text", text: { body } }),
      });
      const rawText = await res.text(); let json: any = {}; try { json = JSON.parse(rawText); } catch { return { providerName: "Meta WhatsApp Cloud", status: "FAILED", errorReason: rawText.slice(0, 120) }; }
      if (res.ok && json?.messages?.[0]?.id) {
        return { providerName: "Meta WhatsApp Cloud", status: "SENT_VERIFIED", providerMessageId: json.messages[0].id };
      }
      return { providerName: "Meta WhatsApp Cloud", status: "FAILED", errorReason: json?.error?.message || `HTTP ${res.status}` };
    } catch (err: unknown) {
      return { providerName: "Meta WhatsApp Cloud", status: "FAILED", errorReason: err instanceof Error ? err.message : "Network error" };
    }
  }

  const provider = (cfg.smsProvider || process.env.SMS_PROVIDER || "").toUpperCase();
  const apiKey = cfg.smsApiKey || process.env.AFRICASTALKING_API_KEY || process.env.SMS_API_KEY || process.env.SMSLEOPARD_API_KEY || process.env.MOBITECH_API_KEY;
  const senderId = cfg.smsSenderId || process.env.AFRICASTALKING_SENDER_ID || process.env.SMS_SHORTCODE || "NEXELIMU";

  if (!provider || !apiKey) {
    return {
      providerName: "Kenyan SMS Gateway (Sandbox Unverified)",
      status: "SANDBOX_SIMULATED",
      providerMessageId: `SIM-SMS-${Date.now()}`,
      errorReason: "Configure this school's SMS Gateway & API Key in Super Admin Console",
    };
  }

  try {
    if (provider === "AFRICASTALKING") {
      const username = (cfg.smsUsername || process.env.AFRICASTALKING_USERNAME || "sandbox").trim().toLowerCase();
      const host = username === "sandbox" ? ["api","sandbox","africastalking","com"].join(".") : ["api","africastalking","com"].join("."); const baseUrl = "https://" + host + "/version1/messaging";
      const params = new URLSearchParams({ username, to: toPhone, message: body });
      if (senderId && senderId !== "NEXELIMU") params.set("from", senderId);
      const res = await fetch(baseUrl, {
        method: "POST",
        headers: { apiKey, Accept: "application/json", "Content-Type": "application/x-www-form-urlencoded" },
        body: params.toString(),
      });
      const json = await res.json();
      const rec = json?.SMSMessageData?.Recipients?.[0];
      if (res.ok && (rec?.status === "Success" || rec?.statusCode === 101)) {
        return { providerName: `AfricasTalking (${username})`, status: "SENT_VERIFIED", providerMessageId: rec.messageId };
      }
      return { providerName: "AfricasTalking", status: "FAILED", errorReason: rec?.status || json?.SMSMessageData?.Message || `HTTP ${res.status}` };
    }

    if (["ADVANTA", "TEXTSMS", "CELCOM", "HOSTPINNACLE"].includes(provider)) {
      const apiUrl = cfg.smsApiUrl || process.env.SMS_API_URL || "";
      const res = await fetch(apiUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ apikey: apiKey, partnerID: cfg.smsPartnerId || process.env.SMS_PARTNER_ID, shortcode: senderId, mobile: msisdn, message: body }),
      });
      const json = await res.json();
      const item = json?.responses?.[0];
      if (res.ok && (item?.["respose-code"] === 200 || item?.["response-code"] === 200 || json?.status === "success")) {
        return { providerName: provider, status: "SENT_VERIFIED", providerMessageId: String(item?.messageid || Date.now()) };
      }
      return { providerName: provider, status: "FAILED", errorReason: item?.["response-description"] || `HTTP ${res.status}` };
    }

    if (provider === "SMSLEOPARD") {
      const secret = cfg.smsApiSecret || process.env.SMSLEOPARD_API_SECRET || "";
      const auth = Buffer.from(`${apiKey}:${secret}`).toString("base64");
      const res = await fetch("https://smsleopard.com", {
        method: "POST",
        headers: { Authorization: `Basic ${auth}`, "Content-Type": "application/json" },
        body: JSON.stringify({ source: senderId, message: body, destination: [{ number: msisdn }] }),
      });
      const json = await res.json();
      if (res.ok && json?.success) {
        return { providerName: "SMSLeopard", status: "SENT_VERIFIED", providerMessageId: json?.recipients?.[0]?.id || String(Date.now()) };
      }
      return { providerName: "SMSLeopard", status: "FAILED", errorReason: json?.message || `HTTP ${res.status}` };
    }

    if (provider === "MOBITECH") {
      const res = await fetch("https://mobitechtechnologies.com", {
        method: "POST",
        headers: { h_api_key: apiKey, "Content-Type": "application/json" },
        body: JSON.stringify({ mobile: msisdn, response_type: "json", sender_name: senderId, service_id: 0, message: body }),
      });
      const json = await res.json();
      if (res.ok && json?.[0]?.status_code === "1000") {
        return { providerName: "Mobitech", status: "SENT_VERIFIED", providerMessageId: String(json?.[0]?.message_id || Date.now()) };
      }
      return { providerName: "Mobitech", status: "FAILED", errorReason: json?.[0]?.status_desc || `HTTP ${res.status}` };
    }

    return { providerName: provider, status: "FAILED", errorReason: `Unsupported provider: ${provider}` };
  } catch (err: unknown) {
    return { providerName: provider, status: "FAILED", errorReason: err instanceof Error ? err.message : "Gateway timeout" };
  }
}
