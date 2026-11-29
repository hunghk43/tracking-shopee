import { NextRequest, NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createServerSupabase } from "@/lib/supabase";
import {
  dbListUser,
  dbGetStats,
  dbCountActive,
  dbAddTracking,
  dbUpdateStatus,
  dbMarkChecked,
  dbFindByCode,
  dbSaveGhnVerify,
  dbClearGhnCaptcha,
  dbClearGhnPhone,
} from "@/lib/db";
import { resolveGhnAuth, type GhnAuth } from "@/lib/ghn-auth";
import { doTrack } from "@/lib/tracker";
import { checkRateLimit, getClientIp } from "@/lib/ratelimit";

const MAX_TRACKINGS = 500;

// GET /api/trackings?user_id=xxx[&include_archived=true]
export async function GET(req: NextRequest) {
  const userId = req.nextUrl.searchParams.get("user_id");
  if (!userId || userId.length > 64)
    return NextResponse.json({ error: "Missing user_id" }, { status: 400 });

  // Rate limit: 60 requests/phút per user
  const rl = checkRateLimit(`get:${userId}`, 60, 60_000);
  if (!rl.allowed)
    return NextResponse.json({ error: "Quá nhiều request, thử lại sau" }, { status: 429 });

  const includeArchived = req.nextUrl.searchParams.get("include_archived") === "true";

  const sb = createServerSupabase();
  const trackings = await dbListUser(sb, userId, includeArchived);
  const stats = dbGetStats(trackings);

  return NextResponse.json({ trackings, stats });
}

// POST /api/trackings  body: { user_id, carrier, tracking_code, nickname? }
export async function POST(req: NextRequest) {
  // Rate limit: 10 lần thêm đơn/phút per IP
  const ip = getClientIp(req);
  const rl = checkRateLimit(`add:${ip}`, 10, 60_000);
  if (!rl.allowed)
    return NextResponse.json({ error: "Quá nhiều request, thử lại sau 1 phút" }, { status: 429 });

  const body = await req.json().catch(() => null);
  if (!body) return NextResponse.json({ error: "Invalid body" }, { status: 400 });

  const { user_id, carrier, tracking_code, nickname } = body;
  if (!user_id || !carrier || !tracking_code) {
    return NextResponse.json({ error: "Missing fields" }, { status: 400 });
  }
  if (typeof user_id !== "string" || user_id.length > 64) {
    return NextResponse.json({ error: "Invalid user_id" }, { status: 400 });
  }

  // Validate carrier
  if (!["ghn", "spx"].includes(carrier)) {
    return NextResponse.json({ error: "Carrier không hợp lệ" }, { status: 400 });
  }

  const code = tracking_code.trim().toUpperCase();
  if (code.length < 5 || code.length > 40) {
    return NextResponse.json({ error: "Mã vận đơn không hợp lệ (5-40 ký tự)" }, { status: 400 });
  }

  const sb = createServerSupabase();

  // Kiểm tra giới hạn trước khi đổi captcha — token Turnstile chỉ dùng một lần.
  const count = await dbCountActive(sb, user_id);
  if (count >= MAX_TRACKINGS) {
    return NextResponse.json(
      { error: `Đã đạt giới hạn ${MAX_TRACKINGS} đơn. Hãy xóa bớt!` },
      { status: 429 }
    );
  }

  let ghnAuth: GhnAuth | null = null;
  if (carrier === "ghn" && (body.captcha_token || body.captcha_pass)) {
    const resolved = await resolveGhnAuth({
      orderCode: code,
      phone: body.phone,
      captchaToken: body.captcha_token,
      phoneVerify: body.phone_verify,
      captchaPass: body.captcha_pass,
      captchaExpiresAt: body.captcha_expires_at,
    });
    if (!resolved.ok) {
      return NextResponse.json(
        { error: resolved.error, error_code: resolved.error_code },
        { status: 400 },
      );
    }
    ghnAuth = resolved.auth;
  }

  const result = await dbAddTracking(sb, user_id, carrier, code, nickname || null);

  if (result === "exists") {
    const existing = await dbFindByCode(sb, user_id, carrier, code);
    const trackResult = existing
      ? await trackSavedOrder(sb, existing.id, carrier, code, ghnAuth)
      : null;
    const trackings = await dbListUser(sb, user_id);
    const stats = dbGetStats(trackings);
    return NextResponse.json({
      message: "exists",
      existed: true,
      track_result: trackResult,
      trackings,
      stats,
    });
  }
  if (!result) {
    return NextResponse.json({ error: "Lỗi thêm đơn" }, { status: 500 });
  }

  const { realId, displayId } = result;
  const trackResult = await trackSavedOrder(sb, realId, carrier, code, ghnAuth);

  const trackings = await dbListUser(sb, user_id);
  const stats = dbGetStats(trackings);

  return NextResponse.json({
    message: "added",
    display_id: displayId,
    track_result: trackResult,
    trackings,
    stats,
  });
}

async function trackSavedOrder(
  sb: SupabaseClient,
  realId: string,
  carrier: string,
  code: string,
  ghnAuth: GhnAuth | null,
) {
  if (carrier === "ghn" && !ghnAuth) return null;

  if (ghnAuth) {
    const saveError = await dbSaveGhnVerify(
      sb,
      realId,
      ghnAuth.phoneVerify,
      ghnAuth.captchaPass,
      ghnAuth.captchaExpiresAt,
    );
    if (saveError) {
      return { ok: false as const, error: saveError, error_code: "CAPTCHA_VERIFY_FAIL" };
    }
  }

  const trackResult = await doTrack(
    carrier,
    code,
    ghnAuth
      ? { phoneVerify: ghnAuth.phoneVerify, captchaPass: ghnAuth.captchaPass }
      : undefined,
  );

  if (trackResult.ok) {
    await dbUpdateStatus(
      sb,
      realId,
      trackResult.status!,
      trackResult.status_time || null,
      !!trackResult.is_delivered,
    );
  } else {
    await dbMarkChecked(sb, realId);
    if (trackResult.error_code === "CAPTCHA_PASS_REQUIRED") {
      await dbClearGhnCaptcha(sb, realId);
    }
    if (trackResult.error_code === "PHONE_VERIFY_FAIL") {
      await dbClearGhnPhone(sb, realId);
    }
  }
  return trackResult;
}
