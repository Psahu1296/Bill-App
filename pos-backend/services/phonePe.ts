/**
 * The only PhonePe code: Payment Gateway, SDK v2 (OAuth / O-Bearer token).
 * Docs: https://developer.phonepe.com/payment-gateway/website-integration/standard-checkout
 *
 * PhonePe counts in paise (₹1 = 100 paise). Exported as one object so tests can replace its methods.
 */
import createHttpError from "http-errors";
import config from "../config/config";

// Sandbox shares one base URL; production uses separate hosts for token vs API
const UAT_BASE       = "https://api-preprod.phonepe.com/apis/pg-sandbox";
const PROD_TOKEN_URL = "https://api.phonepe.com/apis/identity-manager/v1/oauth/token";
const PROD_API_BASE  = "https://api.phonepe.com/apis/pg";

const isProd = () => config.phonePeEnv === "PRODUCTION";
const tokenEndpoint = () => isProd() ? PROD_TOKEN_URL : `${UAT_BASE}/v1/oauth/token`;
const apiBase       = () => isProd() ? PROD_API_BASE  : UAT_BASE;

// These ids go into a URL.
const MERCHANT_ORDER_ID = /^[A-Za-z0-9_-]{1,63}$/;

// PhonePe never heard of the payment, so nobody paid it. Any other error says nothing about the money.
const NO_SUCH_PAYMENT = new Set(["ORDER_NOT_FOUND", "MERCHANT_ORDER_MAPPING_NOT_FOUND", "INVALID_MERCHANT_ORDER_ID"]);
const TIMEOUT_MS = 10_000;
const timeout = () => AbortSignal.timeout(TIMEOUT_MS);

export interface PayRequest {
  merchantOrderId: string;
  amountPaise: number;
  redirectUrl: string;
  message: string;
  customerPhone?: string;
}

export interface PaymentState {
  state: string;
  amount: number; // rupees
  transactionId?: string;
  code?: string;
  message?: string;
}

// ── OAuth token cache ────────────────────────────────────────────────────────
let cachedToken: string | null = null;
let tokenExpiresAt = 0; // Unix ms

async function getAccessToken(): Promise<string> {
  const now = Date.now();
  if (cachedToken && now < tokenExpiresAt - 30_000) return cachedToken;

  const resp = await fetch(tokenEndpoint(), {
    signal: timeout(),
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type:     "client_credentials",
      client_id:      config.phonePeClientId,
      client_secret:  config.phonePeClientSecret,
      client_version: String(config.phonePeClientVersion),
    }),
  });

  if (!resp.ok) {
    const err = await resp.text();
    throw new Error(`PhonePe token fetch failed: ${err}`);
  }

  const json = await resp.json() as {
    access_token: string;
    expires_in:   number | null;
    expires_at:   number;
  };
  cachedToken    = json.access_token;
  tokenExpiresAt = json.expires_at
    ? json.expires_at * 1000
    : now + (json.expires_in ?? 3600) * 1000;
  return cachedToken as string;
}

export const phonePe = {
  isConfigured(): boolean {
    return Boolean(config.phonePeClientId && config.phonePeClientSecret);
  },

  /** Starts a checkout. `ok: false` carries PhonePe's own message, when it sent one. */
  async pay({ merchantOrderId, amountPaise, redirectUrl, message, customerPhone }: PayRequest):
    Promise<{ ok: true; redirectUrl: unknown } | { ok: false; message?: string }> {
    if (!MERCHANT_ORDER_ID.test(merchantOrderId)) throw createHttpError(400, "Invalid order id for payment");
    const token = await getAccessToken();

    const resp = await fetch(`${apiBase()}/checkout/v2/pay`, {
      signal: timeout(),
      method: "POST",
      headers: {
        "Content-Type":  "application/json",
        "Authorization": `O-Bearer ${token}`,
      },
      body: JSON.stringify({
        merchantOrderId,
        amount:      amountPaise,
        expireAfter: 1200,
        paymentFlow: {
          type:         "PG_CHECKOUT",
          message,
          merchantUrls: { redirectUrl },
        },
        ...(customerPhone ? { metaInfo: { udf1: customerPhone } } : {}),
      }),
    });

    const json = await resp.json() as Record<string, unknown>;
    if (!resp.ok) {
      console.error("PhonePe initiate failed:", json);
      return { ok: false, message: json.message as string | undefined };
    }
    return { ok: true, redirectUrl: json.redirectUrl };
  },

  /** Throws when PhonePe can't say: the payment may still have gone through. */
  async getStatus(merchantOrderId: string): Promise<PaymentState> {
    if (!MERCHANT_ORDER_ID.test(merchantOrderId)) return { state: "FAILED", amount: 0, message: "Invalid payment id" };
    const token = await getAccessToken();

    const resp = await fetch(`${apiBase()}/checkout/v2/order/${merchantOrderId}/status`, {
      signal: timeout(),
      headers: {
        "Content-Type":  "application/json",
        "Authorization": `O-Bearer ${token}`,
      },
    });

    const json = await resp.json() as Record<string, unknown>;
    const code = json.code as string | undefined;
    const message = json.message as string | undefined;
    if (!resp.ok) {
      if (code && NO_SUCH_PAYMENT.has(code)) return { state: "FAILED", amount: 0, code, message };
      throw new Error(`PhonePe status check failed (${resp.status} ${code ?? ""})`);
    }
    return {
      state: (json.state as string | undefined) ?? "PENDING",
      amount: Number(json.amount) / 100,
      transactionId: json.orderId as string | undefined,
      code,
      message,
    };
  },
};
