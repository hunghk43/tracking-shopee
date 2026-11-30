import type { TrackResult, Tracking } from "@/types";

export interface RoutePin {
  lat: number;
  lng: number;
}

export interface RouteSummary {
  fromTitle: string;
  fromDetail?: string;
  currentTitle: string;
  currentDetail?: string;
  nextTitle: string;
  nextDetail?: string;
  pin?: RoutePin;
}

function clean(value?: string | null): string {
  return (value || "").trim();
}

/**
 * Đổi chuỗi tọa độ thành điểm bản đồ hợp lệ.
 *
 * @param lat - Vĩ độ dạng chuỗi từ API.
 * @param lng - Kinh độ dạng chuỗi từ API.
 * @returns Điểm đã kiểm tra, hoặc undefined nếu trống hay ngoài phạm vi.
 */
function toPin(lat?: string, lng?: string): RoutePin | undefined {
  if (!lat || !lng) return undefined;
  const la = Number(lat);
  const ln = Number(lng);
  if (!Number.isFinite(la) || !Number.isFinite(ln)) return undefined;
  if (Math.abs(la) > 90 || Math.abs(ln) > 180) return undefined;
  if (la === 0 && ln === 0) return undefined;
  return { lat: la, lng: ln };
}

/**
 * Lấy ghim mới nhất trên hành trình SPX.
 *
 * Ưu tiên tọa độ điểm kế, rồi tới tọa độ điểm hiện tại.
 *
 * @param result - Kết quả tra cứu đã có history.
 * @returns Ghim, hoặc undefined khi không mốc nào có tọa độ.
 */
function latestPin(result: TrackResult): RoutePin | undefined {
  const history = result.history || [];
  for (let i = history.length - 1; i >= 0; i -= 1) {
    const event = history[i];
    const pin = toPin(event.next_lat, event.next_lng)
      || toPin(event.current_lat, event.current_lng);
    if (pin) return pin;
  }
  return undefined;
}

/**
 * Dựng nhãn điểm đi, hiện tại và điểm kế từ dữ liệu đơn sẵn có.
 *
 * @param tracking - Đơn trong danh sách, dùng để biết hãng.
 * @param result - Kết quả tra cứu mới nhất. Null khi chưa tra.
 * @returns Tóm tắt cho bảng lộ trình, hoặc null khi tra cứu chưa thành công.
 */
export function buildRouteSummary(
  tracking: Tracking,
  result: TrackResult | null,
): RouteSummary | null {
  if (!result?.ok) return null;

  if (tracking.carrier === "ghn") {
    const info = (result.order_info || {}) as Record<string, string>;
    return {
      fromTitle: clean(info.from_name) || "Người gửi",
      fromDetail: clean(info.from_address) || undefined,
      currentTitle: clean(result.status) || "Đang cập nhật",
      currentDetail: clean(result.status_time) || undefined,
      nextTitle: clean(info.to_name) || "Người nhận",
      nextDetail: clean(info.to_address) || undefined,
    };
  }

  const history = result.history || [];
  const firstLoc = history.find((item) => clean(item.location))?.location;
  const currentLoc = [...history]
    .reverse()
    .find((item) => clean(item.location))?.location;
  const nextLoc = [...history]
    .reverse()
    .find((item) => clean(item.next_location))?.next_location;
  const status = clean(result.status);
  const place = clean(currentLoc);

  return {
    fromTitle: clean(firstLoc) || "Điểm lấy",
    currentTitle: place || status || "Đang cập nhật",
    currentDetail: place && status && place !== status
      ? status
      : clean(result.status_time) || undefined,
    nextTitle: clean(nextLoc)
      || (result.is_delivered ? "Đã giao" : "Chưa có điểm kế"),
    pin: latestPin(result),
  };
}

/**
 * URL nhúng OpenStreetMap cho một ghim, không cần API key.
 *
 * @param pin - Tọa độ cần đánh dấu.
 * @returns URL iframe bản đồ.
 */
export function osmEmbedUrl(pin: RoutePin): string {
  const pad = 0.03;
  const bbox = [
    pin.lng - pad,
    pin.lat - pad,
    pin.lng + pad,
    pin.lat + pad,
  ].join(",");
  const marker = `${pin.lat},${pin.lng}`;
  return (
    "https://www.openstreetmap.org/export/embed.html"
    + `?bbox=${encodeURIComponent(bbox)}`
    + `&layer=mapnik&marker=${encodeURIComponent(marker)}`
  );
}

/**
 * Link Google Maps mở tab mới cho cùng một ghim.
 *
 * @param pin - Tọa độ cần mở.
 * @returns URL Google Maps.
 */
export function googleMapsUrl(pin: RoutePin): string {
  return `https://www.google.com/maps?q=${pin.lat},${pin.lng}`;
}
