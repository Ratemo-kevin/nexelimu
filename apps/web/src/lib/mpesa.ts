import { SchoolIntegrations } from "./vault";

export interface StkPushResult {
  status: "PENDING_STK" | "SANDBOX_RECORDED" | "FAILED";
  checkoutRequestId?: string;
  receiptNo: string;
  message: string;
}

export async function initiateMpesaStkPush(input: {
  phone: string; // 2547XXXXXXXX
  amountKes: number;
  accountRef: string; // e.g., ADM-1001
  description: string;
  cfg: SchoolIntegrations;
}): Promise<StkPushResult> {
  const { phone, amountKes, accountRef, description, cfg } = input;
  const msisdn = phone.replace("+", "");
  const shortcode = cfg.mpesaShortcode || process.env.MPESA_SHORTCODE;
  const consumerKey = cfg.mpesaConsumerKey || process.env.MPESA_CONSUMER_KEY;
  const consumerSecret = cfg.mpesaConsumerSecret || process.env.MPESA_CONSUMER_SECRET;
  const passkey = cfg.mpesaPasskey || process.env.MPESA_PASSKEY;

  if (!shortcode || !consumerKey || !consumerSecret || !passkey) {
    return {
      status: "SANDBOX_RECORDED",
      receiptNo: `SIM-${Date.now().toString().slice(-7)}`,
      message: "Daraja Consumer Key/Passkey not set — recorded as simulated receipt.",
    };
  }

  const host =
    cfg.mpesaEnvironment === "production"
      ? ["api", "safaricom", "co", "ke"].join(".")
      : ["sandbox", "safaricom", "co", "ke"].join(".");

  try {
    const auth = Buffer.from(`${consumerKey}:${consumerSecret}`).toString("base64");
    const tokenRes = await fetch(`https://${host}/oauth/v1/generate?grant_type=client_credentials`, {
      headers: { Authorization: `Basic ${auth}` },
    });
    const tokenJson = await tokenRes.json();
    const accessToken = tokenJson?.access_token;
    if (!accessToken) {
      return {
        status: "FAILED",
        receiptNo: `ERR-${Date.now().toString().slice(-6)}`,
        message: tokenJson?.errorMessage || "Failed to obtain Daraja OAuth token.",
      };
    }

    const ts = new Date().toISOString().replace(/[-:TZ.]/g, "").slice(0, 14);
    const password = Buffer.from(`${shortcode}${passkey}${ts}`).toString("base64");
    const callbackUrl = process.env.MPESA_CALLBACK_URL || "https://nexelimu.com";

    const stkRes = await fetch(`https://${host}/mpesa/stkpush/v1/processrequest`, {
      method: "POST",
      headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        BusinessShortCode: shortcode,
        Password: password,
        Timestamp: ts,
        TransactionType: "CustomerPayBillOnline",
        Amount: Math.round(amountKes),
        PartyA: msisdn,
        PartyB: shortcode,
        PhoneNumber: msisdn,
        CallBackURL: callbackUrl,
        AccountReference: accountRef.slice(0, 12),
        TransactionDesc: description.slice(0, 13),
      }),
    });

    const stkJson = await stkRes.json();
    if (stkRes.ok && stkJson?.ResponseCode === "0") {
      return {
        status: "PENDING_STK",
        checkoutRequestId: stkJson.CheckoutRequestID,
        receiptNo: `STK-${stkJson.CheckoutRequestID.slice(-8)}`,
        message: stkJson.CustomerMessage || "STK Push sent to parent phone. Awaiting M-Pesa PIN.",
      };
    }

    return {
      status: "FAILED",
      receiptNo: `ERR-${Date.now().toString().slice(-6)}`,
      message: stkJson?.errorMessage || stkJson?.ResponseDescription || `Daraja HTTP ${stkRes.status}`,
    };
  } catch (err: unknown) {
    return {
      status: "FAILED",
      receiptNo: `ERR-${Date.now().toString().slice(-6)}`,
      message: err instanceof Error ? err.message : "Safaricom Daraja network error",
    };
  }
}
