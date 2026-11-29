import type { Tracking } from "@/types";

/**
 * Site key công khai trong trang donhang.ghn.vn.
 * Widget Turnstile dùng key này. GHN có thể chỉ cho phép hostname của họ.
 */
export const GHN_TURNSTILE_SITE_KEY = "0x4AAAAAABDVpljCwPR8OfWh";

/**
 * Chuẩn hóa SĐT theo trang GHN.
 * Đúng 4 chữ số thì giữ nguyên. Số đầy đủ đưa về dạng 0xxxxxxxxx.
 */
export function normalizeGhnPhone(input: string): string {
  const compact = (input ?? "").replace(/[\s.\-()]/g, "");
  if (/^\d{4}$/.test(compact)) return compact;

  let phone = compact;
  if (phone.startsWith("+84")) phone = `0${phone.slice(3)}`;
  else if (phone.startsWith("84") && phone.length >= 10) {
    phone = `0${phone.slice(2)}`;
  } else if (phone !== "" && !phone.startsWith("0")) phone = `0${phone}`;

  if (phone.length < 9 || !/^\d+$/.test(phone)) return "";
  return phone;
}

export type GhnVerifyMode = "phone" | "captcha";

/** UI cần hỏi SĐT, captcha, hoặc tra cứu được ngay. */
export function ghnVerifyMode(
  tracking: Pick<
    Tracking,
    "carrier" | "ghn_phone_verify" | "ghn_captcha_expires_at"
  >,
  errorCode?: string,
): GhnVerifyMode | null {
  if (tracking.carrier !== "ghn") return null;

  const needsPhone =
    errorCode === "PHONE_VERIFY_REQUIRED" ||
    errorCode === "PHONE_VERIFY_FAIL" ||
    !tracking.ghn_phone_verify;

  if (
    errorCode === "CAPTCHA_PASS_REQUIRED" ||
    errorCode === "CAPTCHA_VERIFY_FAIL"
  ) {
    return needsPhone ? "phone" : "captcha";
  }
  if (needsPhone) return "phone";

  const expires = tracking.ghn_captcha_expires_at
    ? new Date(tracking.ghn_captcha_expires_at).getTime()
    : 0;
  if (expires <= Date.now()) return "captcha";
  return null;
}
