/** Trang tra cứu chính thức. Captcha của GHN chỉ chạy trên hostname này. */
export function ghnTrackingUrl(code: string): string {
  const orderCode = code.trim().toUpperCase();
  return `https://donhang.ghn.vn/?order_code=${encodeURIComponent(orderCode)}`;
}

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
