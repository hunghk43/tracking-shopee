/**
 * Database helpers dùng Supabase (server-side only)
 * Tất cả hàm đều nhận supabase client từ ngoài vào để tái sử dụng.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Tracking, TrackingStats } from "@/types";
import { isStatusCancelled, isStatusReturned } from "@/lib/tracker";

export async function dbCountActive(
  sb: SupabaseClient,
  userId: string
): Promise<number> {
  const { count } = await sb
    .from("trackings")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("is_archived", false);
  return count || 0;
}

async function nextDisplayId(
  sb: SupabaseClient,
  userId: string,
): Promise<number> {
  // Lấy max display_id + 1 → số tăng dần theo thứ tự thêm vào
  // Không tái dụng số của đơn đã xóa (gap không được lấp)
  const { data } = await sb
    .from("trackings")
    .select("display_id")
    .eq("user_id", userId)
    .not("display_id", "is", null)
    .order("display_id", { ascending: false })
    .limit(1);

  const max = data && data.length > 0 ? (data[0].display_id as number) : 0;
  return max + 1;
}

export async function dbAddTracking(
  sb: SupabaseClient,
  userId: string,
  carrier: string,
  code: string,
  nickname: string | null
): Promise<{ realId: string; displayId: number } | null | "exists"> {
  const now = new Date().toISOString();
  const displayId = await nextDisplayId(sb, userId);

  const { data, error } = await sb
    .from("trackings")
    .insert({
      user_id: userId,
      carrier,
      tracking_code: code,
      nickname,
      created_at: now,
      display_id: displayId,
      is_delivered: false,
      is_archived: false,
    })
    .select("id, display_id")
    .single();

  if (!error && data) {
    return { realId: data.id, displayId: data.display_id };
  }

  // Đã tồn tại (conflict) → unarchive
  if (error?.code === "23505") {
    const { data: existing } = await sb
      .from("trackings")
      .select("id, display_id, is_archived, nickname")
      .eq("user_id", userId)
      .eq("carrier", carrier)
      .eq("tracking_code", code)
      .single();

    if (!existing) return null;

    const newDispId =
      existing.is_archived || !existing.display_id
        ? await nextDisplayId(sb, userId)
        : existing.display_id;

    await sb
      .from("trackings")
      .update({
        is_archived: false,
        nickname: nickname || existing.nickname,
        display_id: newDispId,
      })
      .eq("id", existing.id);

    return "exists";
  }

  return null;
}

export async function dbGetByDisplayId(
  sb: SupabaseClient,
  userId: string,
  displayId: number
): Promise<Tracking | null> {
  const { data } = await sb
    .from("trackings")
    .select("*")
    .eq("user_id", userId)
    .eq("display_id", displayId)
    .eq("is_archived", false)
    .single();
  return (data as Tracking) || null;
}

export async function dbGetById(
  sb: SupabaseClient,
  id: string,
  userId: string
): Promise<Tracking | null> {
  const { data } = await sb
    .from("trackings")
    .select("*")
    .eq("id", id)
    .eq("user_id", userId)
    .single();
  return (data as Tracking) || null;
}

export async function dbListUser(
  sb: SupabaseClient,
  userId: string,
  includeArchived = false
): Promise<Tracking[]> {
  let query = sb
    .from("trackings")
    .select("*")
    .eq("user_id", userId)
    .order("display_id", { ascending: false }); // Đơn mới nhất (số lớn) lên đầu

  if (!includeArchived) query = query.eq("is_archived", false);

  const { data } = await query;
  return ((data as Tracking[]) || []).map(stripTrackingSecrets);
}

/** Bỏ captcha_pass trước khi trả đơn cho trình duyệt. */
export function stripTrackingSecrets(tracking: Tracking): Tracking {
  return { ...tracking, ghn_captcha_pass: null };
}

export async function dbFindByCode(
  sb: SupabaseClient,
  userId: string,
  carrier: string,
  code: string,
): Promise<Tracking | null> {
  const { data } = await sb
    .from("trackings")
    .select("*")
    .eq("user_id", userId)
    .eq("carrier", carrier)
    .eq("tracking_code", code)
    .maybeSingle();
  return (data as Tracking) || null;
}

export async function dbSaveGhnVerify(
  sb: SupabaseClient,
  id: string,
  phoneVerify: string,
  captchaPass: string,
  captchaExpiresAt: string,
): Promise<string | null> {
  const { error } = await sb
    .from("trackings")
    .update({
      ghn_phone_verify: phoneVerify,
      ghn_captcha_pass: captchaPass,
      ghn_captcha_expires_at: captchaExpiresAt,
    })
    .eq("id", id);
  if (!error) return null;
  if ((error.message || "").includes("ghn_")) {
    return "Cần cập nhật database: chạy ALTER TABLE trong supabase/schema.sql";
  }
  return "Không lưu được xác minh GHN";
}

export async function dbClearGhnCaptcha(
  sb: SupabaseClient,
  id: string,
): Promise<void> {
  await sb
    .from("trackings")
    .update({
      ghn_captcha_pass: null,
      ghn_captcha_expires_at: null,
    })
    .eq("id", id);
}

export async function dbClearGhnPhone(
  sb: SupabaseClient,
  id: string,
): Promise<void> {
  await sb
    .from("trackings")
    .update({
      ghn_phone_verify: null,
      ghn_captcha_pass: null,
      ghn_captcha_expires_at: null,
    })
    .eq("id", id);
}

export async function dbUpdateStatus(
  sb: SupabaseClient,
  id: string,
  status: string,
  statusTime: string | null,
  isDelivered: boolean
): Promise<void> {
  await sb
    .from("trackings")
    .update({
      last_status: status,
      last_status_time: statusTime,
      last_checked_at: new Date().toISOString(),
      is_delivered: isDelivered,
    })
    .eq("id", id);
}

export async function dbMarkChecked(
  sb: SupabaseClient,
  id: string
): Promise<void> {
  await sb
    .from("trackings")
    .update({ last_checked_at: new Date().toISOString() })
    .eq("id", id);
}

export async function dbUpdateNickname(
  sb: SupabaseClient,
  id: string,
  userId: string,
  nickname: string | null
): Promise<boolean> {
  const { error } = await sb
    .from("trackings")
    .update({ nickname })
    .eq("id", id)
    .eq("user_id", userId);
  return !error;
}

export async function dbArchive(
  sb: SupabaseClient,
  id: string,
  userId: string
): Promise<boolean> {
  const { error } = await sb
    .from("trackings")
    .update({ is_archived: true })
    .eq("id", id)
    .eq("user_id", userId);
  return !error;
}

export async function dbArchiveDelivered(
  sb: SupabaseClient,
  userId: string
): Promise<number> {
  const { data } = await sb
    .from("trackings")
    .select("id, last_status, is_delivered")
    .eq("user_id", userId)
    .eq("is_archived", false);

  if (!data) return 0;

  const toArchive = data
    .filter((t: { id: string; last_status: string | null; is_delivered: boolean }) => {
      const s = (t.last_status || "").toLowerCase();
      return (
        t.is_delivered ||
        s.includes("giao hàng thành công") ||
        s.includes("delivered")
      );
    })
    .map((t: { id: string }) => t.id);

  if (!toArchive.length) return 0;

  await sb
    .from("trackings")
    .update({ is_archived: true })
    .in("id", toArchive);

  return toArchive.length;
}

async function dbArchiveByStatus(
  sb: SupabaseClient,
  userId: string,
  kind: "cancelled" | "returned",
): Promise<number> {
  const { data } = await sb
    .from("trackings")
    .select("id, last_status, is_delivered")
    .eq("user_id", userId)
    .eq("is_archived", false);

  if (!data) return 0;

  const toArchive = data
    .filter((t: { id: string; last_status: string | null; is_delivered: boolean }) => {
      if (t.is_delivered) return false;
      if (kind === "cancelled") return isStatusCancelled(t.last_status);
      return !isStatusCancelled(t.last_status) && isStatusReturned(t.last_status);
    })
    .map((t: { id: string }) => t.id);

  if (!toArchive.length) return 0;

  await sb
    .from("trackings")
    .update({ is_archived: true })
    .in("id", toArchive);

  return toArchive.length;
}

export async function dbArchiveCancelled(
  sb: SupabaseClient,
  userId: string,
): Promise<number> {
  return dbArchiveByStatus(sb, userId, "cancelled");
}

export async function dbArchiveReturned(
  sb: SupabaseClient,
  userId: string,
): Promise<number> {
  return dbArchiveByStatus(sb, userId, "returned");
}

export async function dbAutoArchiveOld(
  sb: SupabaseClient,
  days = 30
): Promise<void> {
  const cutoff = new Date(
    Date.now() - days * 24 * 60 * 60 * 1000
  ).toISOString();
  await sb
    .from("trackings")
    .update({ is_archived: true })
    .eq("is_delivered", true)
    .eq("is_archived", false)
    .lt("last_checked_at", cutoff);
}

function isOpenStatus(status: string | null): boolean {
  const s = (status || "").toLowerCase();
  return (
    !s.includes("huỷ") &&
    !s.includes("hủy") &&
    !s.includes("cancel") &&
    !s.includes("hoàn") &&
    !s.includes("trả về") &&
    !s.includes("return")
  );
}

function byLastChecked(a: Tracking, b: Tracking): number {
  if (!a.last_checked_at && !b.last_checked_at) return 0;
  if (!a.last_checked_at) return -1;
  if (!b.last_checked_at) return 1;
  return a.last_checked_at.localeCompare(b.last_checked_at);
}

export async function dbGetToCheck(
  sb: SupabaseClient,
  limit = 50
): Promise<Tracking[]> {
  // Đơn GHN chỉ quét khi còn captcha_pass. Đơn hết hạn không chiếm slot cron.
  const base = () =>
    sb
      .from("trackings")
      .select("*")
      .eq("is_archived", false)
      .eq("is_delivered", false)
      .order("last_checked_at", { ascending: true, nullsFirst: true })
      .limit(limit);

  const others = await base().neq("carrier", "ghn");
  const ghn = await base()
    .eq("carrier", "ghn")
    .not("ghn_phone_verify", "is", null)
    .gt("ghn_captcha_expires_at", new Date().toISOString());

  if (others.error) console.error("[CRON] Lỗi đọc đơn:", others.error.message);
  if (ghn.error) console.error("[CRON] Bỏ qua GHN:", ghn.error.message);

  const otherRows = (others.data || []) as Tracking[];
  const ghnRows = (ghn.error || !ghn.data ? [] : ghn.data) as Tracking[];
  const rows = [...otherRows, ...ghnRows];

  return rows.filter((t) => isOpenStatus(t.last_status)).sort(byLastChecked).slice(0, limit);
}

export function dbGetStats(trackings: Tracking[]): TrackingStats {
  const stats: TrackingStats = {
    total: trackings.length,
    in_transit: 0,
    delivered: 0,
    cancelled: 0,
    returned: 0,
  };

  for (const t of trackings) {
    const s = (t.last_status || "").toLowerCase();
    if (
      t.is_delivered ||
      s.includes("giao hàng thành công") ||
      s.includes("delivered")
    ) {
      stats.delivered++;
    } else if (s.includes("huỷ") || s.includes("hủy") || s.includes("cancel")) {
      stats.cancelled++;
    } else if (s.includes("hoàn") || s.includes("trả về") || s.includes("return")) {
      stats.returned++;
    } else if (s) {
      // Chỉ đếm vào in_transit khi có last_status thực sự
      // Đơn chưa tra cứu (last_status = null/"") không tính vào "Đang VC"
      stats.in_transit++;
    }
    // last_status trống → chỉ tính vào total, không vào in_transit
  }

  return stats;
}
