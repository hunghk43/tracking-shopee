export type Carrier = "ghn" | "spx";

export interface Tracking {
  id: string;
  user_id: string;
  carrier: Carrier;
  tracking_code: string;
  nickname: string | null;
  last_status: string | null;
  last_status_time: string | null;
  last_checked_at: string | null;
  is_delivered: boolean;
  is_archived: boolean;
  created_at: string;
  display_id: number;
  /** SHA-256 mã đơn + SĐT. Không lưu số điện thoại gốc. */
  ghn_phone_verify?: string | null;
  /** Pass ngắn hạn do GHN cấp sau captcha. Không gửi ra client. */
  ghn_captcha_pass?: string | null;
  ghn_captcha_expires_at?: string | null;
}

export interface TrackingStats {
  total: number;
  in_transit: number;
  delivered: number;
  cancelled: number;
  returned: number;
}

export interface TrackHistory {
  time: string;
  status: string;
  location: string;
  next_location?: string;
  next_lat?: string;
  next_lng?: string;
  milestone_code?: number;
  reason?: string;
}

export interface CallLog {
  time: string;
  content: string;
}

export interface SmsLog {
  time: string;
  content: string;
}

export interface TrackResult {
  ok: boolean;
  status?: string;
  status_time?: string | null;
  is_delivered?: boolean;
  history?: TrackHistory[];
  call_logs?: CallLog[];
  sms_logs?: SmsLog[];
  order_info?: Record<string, unknown>;
  milestone_code?: number;
  shopee_order_id?: string;
  error?: string;
  error_code?: string;
}

/** Dữ liệu xác minh GHN do client gửi khi thêm hoặc làm mới đơn. */
export interface GhnVerifyPayload {
  phone?: string;
  captchaToken?: string;
  phoneVerify?: string;
  captchaPass?: string;
  captchaExpiresAt?: string;
}

export interface PushSubscriptionPayload {
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
}

export type FilterMode = "all" | "intransit" | "delivered" | "cancelled";
