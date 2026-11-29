"use client";

import { ghnTrackingUrl } from "@/lib/ghn-phone";

export function openGhnTracking(code: string): void {
  window.open(ghnTrackingUrl(code), "_blank", "noopener,noreferrer");
}

export function GhnOfficialNotice({
  code,
}: {
  code: string;
}) {
  const href = ghnTrackingUrl(code);
  return (
    <div
      className="rounded-xl p-4 space-y-3"
      style={{ background: "var(--color-card)", border: "1px solid var(--color-border)" }}
    >
      <div>
        <p className="text-sm font-semibold" style={{ color: "var(--color-primary)" }}>
          Tra cứu GHN trên trang chính thức
        </p>
        <p className="text-xs mt-1" style={{ color: "var(--color-muted)" }}>
          GHN chỉ xác minh số điện thoại và captcha tại donhang.ghn.vn. App lưu mã và ghi chú, không tự cập nhật hành trình GHN.
        </p>
      </div>
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center justify-center w-full py-2.5 rounded-xl text-sm font-semibold"
        style={{ background: "var(--color-accent-blue)", color: "#fff" }}
      >
        Mở trang GHN
      </a>
    </div>
  );
}
