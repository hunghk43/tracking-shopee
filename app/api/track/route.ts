import { NextRequest, NextResponse } from "next/server";
import { resolveGhnAuth } from "@/lib/ghn-auth";
import { doTrack, detectCarrier } from "@/lib/tracker";

// POST /api/track  body: { carrier?, tracking_code }
// Quick track không lưu DB — dùng cho tra cứu nhanh
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  if (!body) return NextResponse.json({ error: "Invalid body" }, { status: 400 });

  let { carrier, tracking_code } = body;
  if (!tracking_code)
    return NextResponse.json({ error: "Missing tracking_code" }, { status: 400 });

  const code = String(tracking_code).trim().toUpperCase();
  if (code.length < 5 || code.length > 40)
    return NextResponse.json({ error: "Mã không hợp lệ (5–40 ký tự)" }, { status: 400 });

  // Auto detect nếu không truyền carrier
  if (!carrier) {
    carrier = detectCarrier(code);
    if (!carrier)
      return NextResponse.json(
        { error: "Không thể tự động nhận diện hãng. Vui lòng chọn GHN hoặc SPX." },
        { status: 400 }
      );
  }

  if (!["ghn", "spx"].includes(carrier))
    return NextResponse.json({ error: "Carrier không hợp lệ" }, { status: 400 });

  let auth: { phoneVerify: string; captchaPass: string } | undefined;
  let ghnVerify: {
    phoneVerify: string;
    captchaPass: string;
    captchaExpiresAt: string;
  } | undefined;

  if (carrier === "ghn") {
    const resolved = await resolveGhnAuth({
      orderCode: code,
      phone: body.phone,
      captchaToken: body.captcha_token,
      phoneVerify: body.phone_verify,
      captchaPass: body.captcha_pass,
      captchaExpiresAt: body.captcha_expires_at,
    });
    if (!resolved.ok) {
      return NextResponse.json({
        result: {
          ok: false,
          error: resolved.error,
          error_code: resolved.error_code,
        },
      });
    }
    auth = resolved.auth;
    ghnVerify = resolved.auth;
  }

  const result = await doTrack(carrier, code, auth);
  return NextResponse.json({
    result,
    carrier,
    code,
    ghn_verify: result.ok ? ghnVerify : undefined,
  });
}
