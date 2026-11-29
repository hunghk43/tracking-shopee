import { createHash } from "crypto";

import { normalizeGhnPhone } from "@/lib/ghn-phone";

const CAPTCHA_URL =
  "https://fe-online-gateway.ghn.vn/order-tracking/public-api/captcha/verify";
const HTTP_TIMEOUT = 15000;

export interface GhnAuth {
  phoneVerify: string;
  captchaPass: string;
  captchaExpiresAt: string;
}

export interface GhnAuthFailure {
  ok: false;
  error: string;
  error_code: string;
}

export interface GhnAuthInput {
  orderCode: string;
  phone?: string | null;
  captchaToken?: string | null;
  phoneVerify?: string | null;
  captchaPass?: string | null;
  captchaExpiresAt?: string | null;
}

const HASH_RE = /^[a-f0-9]{64}$/;

/** SHA-256 của `MÃ_ĐƠN|số` — đúng cách trang GHN tạo phone_verify. */
export function ghnPhoneVerifyHash(orderCode: string, phone: string): string {
  const code = orderCode.trim().toUpperCase();
  const normalized = normalizeGhnPhone(phone);
  if (!code || !normalized) return "";
  return createHash("sha256").update(`${code}|${normalized}`, "utf8").digest("hex");
}

function failure(error: string, errorCode: string): GhnAuthFailure {
  return { ok: false, error, error_code: errorCode };
}

function passStillValid(pass: string | null | undefined, expiresAt: string | null | undefined): boolean {
  if (!pass || !expiresAt) return false;
  const expires = new Date(expiresAt).getTime();
  return !Number.isNaN(expires) && expires > Date.now();
}

/**
 * Đổi token Turnstile lấy captcha_pass.
 * Người dùng phải tự giải captcha trên trình duyệt. Hàm này không giải hộ.
 */
export async function verifyGhnCaptcha(
  orderCode: string,
  turnstileToken: string,
): Promise<{ captchaPass: string; captchaExpiresAt: string } | GhnAuthFailure> {
  const code = orderCode.trim().toUpperCase();
  const token = turnstileToken.trim();
  if (!code || !token || token.length > 4096) {
    return failure(
      "Vui lòng hoàn tất ô xác minh trước khi tra cứu GHN.",
      "CAPTCHA_PASS_REQUIRED",
    );
  }

  let payload: Record<string, unknown>;
  try {
    const res = await fetch(CAPTCHA_URL, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        token: "",
        "cloudflare-captcha-token": token,
        Origin: "https://donhang.ghn.vn",
        Referer: `https://donhang.ghn.vn/?order_code=${code}`,
      },
      body: JSON.stringify({ order_code: code }),
      signal: AbortSignal.timeout(HTTP_TIMEOUT),
    });
    payload = (await res.json().catch(() => null)) as Record<string, unknown>;
    if (!payload || typeof payload !== "object") {
      return failure("GHN không trả kết quả xác minh.", "CAPTCHA_VERIFY_FAIL");
    }
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : String(e);
    return failure(`Không kết nối được GHN: ${msg}`, "CAPTCHA_VERIFY_FAIL");
  }

  const data = (payload.data || {}) as Record<string, unknown>;
  const captchaPass = typeof data.captcha_pass === "string" ? data.captcha_pass : "";
  if (payload.code === 200 && captchaPass) {
    const ttlSec = Number(data.expires_in);
    const ttlMs = Math.max((Number.isFinite(ttlSec) ? ttlSec : 120) * 1000 - 20_000, 15_000);
    return {
      captchaPass,
      captchaExpiresAt: new Date(Date.now() + ttlMs).toISOString(),
    };
  }

  const codeMessage = String(payload.code_message || "");
  const message = typeof payload.message === "string" ? payload.message : "";
  return failure(
    message
      ? `Xác minh GHN thất bại: ${message}`
      : "Xác minh captcha không thành công. Hãy thử lại.",
    codeMessage || "CAPTCHA_VERIFY_FAIL",
  );
}

/**
 * Lấy phone_verify và captcha_pass để gọi API GHN.
 * Token mới được ưu tiên. Pass còn hạn thì dùng lại, không bắt giải captcha lần nữa.
 */
export async function resolveGhnAuth(
  input: GhnAuthInput,
): Promise<{ ok: true; auth: GhnAuth } | GhnAuthFailure> {
  const code = input.orderCode.trim().toUpperCase();
  let phoneVerify = "";

  if (input.phone != null && String(input.phone).trim() !== "") {
    phoneVerify = ghnPhoneVerifyHash(code, String(input.phone));
    if (!phoneVerify) {
      return failure(
        "Số điện thoại không hợp lệ. Nhập đủ số hoặc đúng 4 số cuối.",
        "PHONE_VERIFY_REQUIRED",
      );
    }
  } else if (input.phoneVerify && HASH_RE.test(input.phoneVerify)) {
    phoneVerify = input.phoneVerify;
  } else {
    return failure(
      "Vui lòng nhập số điện thoại người gửi hoặc người nhận trên đơn GHN.",
      "PHONE_VERIFY_REQUIRED",
    );
  }

  const token = typeof input.captchaToken === "string" ? input.captchaToken.trim() : "";
  if (token) {
    const verified = await verifyGhnCaptcha(code, token);
    if ("ok" in verified) return verified;
    return {
      ok: true,
      auth: {
        phoneVerify,
        captchaPass: verified.captchaPass,
        captchaExpiresAt: verified.captchaExpiresAt,
      },
    };
  }

  if (passStillValid(input.captchaPass, input.captchaExpiresAt) && input.captchaPass && input.captchaExpiresAt) {
    return {
      ok: true,
      auth: {
        phoneVerify,
        captchaPass: input.captchaPass,
        captchaExpiresAt: input.captchaExpiresAt,
      },
    };
  }

  return failure(
    "Phiên xác minh GHN đã hết hạn. Vui lòng xác minh lại.",
    "CAPTCHA_PASS_REQUIRED",
  );
}
