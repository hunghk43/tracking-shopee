"use client";

import { useState, useEffect } from "react";

interface Props {
  userId: string;
  open: boolean;
  onClose: () => void;
  onToast: (type: "success" | "error" | "info", title: string, msg?: string) => void;
}

type SupportState = "checking" | "unsupported" | "ios-not-installed" | "supported";

export default function PushNotificationBtn({ userId, open, onClose, onToast }: Props) {
  const [supportState, setSupportState] = useState<SupportState>("checking");
  const [permission, setPermission] = useState<NotificationPermission>("default");
  const [subscribed, setSubscribed] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    detectSupport();
  }, []);

  function isIos() {
    return /iphone|ipad|ipod/i.test(navigator.userAgent);
  }

  function isInStandaloneMode() {
    return (
      ("standalone" in navigator && (navigator as { standalone?: boolean }).standalone === true) ||
      window.matchMedia("(display-mode: standalone)").matches
    );
  }

  async function detectSupport() {
    if (typeof window === "undefined") return;

    // iOS: chỉ hỗ trợ khi đã "Add to Home Screen"
    if (isIos()) {
      if (!isInStandaloneMode()) {
        setSupportState("ios-not-installed");
        return;
      }
    }

    // Kiểm tra browser support
    if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
      setSupportState("unsupported");
      return;
    }

    setSupportState("supported");
    setPermission(Notification.permission);
    await checkSubscription();
  }

  async function checkSubscription() {
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      setSubscribed(!!sub);
    } catch { /* ignore */ }
  }

  async function subscribe() {
    if (!process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY) {
      onToast("error", "Chưa cấu hình VAPID", "Liên hệ admin để bật thông báo");
      return;
    }

    setLoading(true);
    try {
      const reg = await navigator.serviceWorker.ready;
      const perm = await Notification.requestPermission();
      setPermission(perm);

      if (perm !== "granted") {
        onToast("error", "Thông báo bị chặn", "Vào Settings trình duyệt → cho phép thông báo từ trang này");
        return;
      }

      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!),
      });

      const subJson = sub.toJSON() as {
        endpoint: string;
        keys: { p256dh: string; auth: string };
      };

      const res = await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ user_id: userId, subscription: subJson }),
      });

      if (!res.ok) throw new Error("Lưu subscription thất bại");

      setSubscribed(true);
      onToast("success", "🔔 Đã bật thông báo!", "Sẽ thông báo mỗi khi đơn có cập nhật");
    } catch (e) {
      console.error(e);
      onToast("error", "Lỗi bật thông báo", String(e));
    } finally {
      setLoading(false);
    }
  }

  async function unsubscribe() {
    setLoading(true);
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      if (sub) {
        await fetch("/api/push/subscribe", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ endpoint: sub.endpoint }),
        });
        await sub.unsubscribe();
      }
      setSubscribed(false);
      onToast("info", "Đã tắt thông báo");
    } catch (e) {
      onToast("error", "Lỗi tắt thông báo", String(e));
    } finally {
      setLoading(false);
    }
  }

  if (!open) return null;

  let body: React.ReactNode;
  if (supportState === "checking") {
    body = (
      <p className="text-sm" style={{ color: "var(--color-muted)" }}>
        Đang kiểm tra thông báo trên máy này…
      </p>
    );
  } else if (supportState === "ios-not-installed") {
    body = (
      <>
        <p className="text-sm font-semibold mb-2" style={{ color: "var(--color-primary)" }}>
          Cài web lên màn hình chính
        </p>
        <p className="text-sm mb-3" style={{ color: "var(--color-secondary)" }}>
          Safari trên iPhone chỉ nhận thông báo sau khi app nằm trên màn hình chính.
        </p>
        <ol className="text-sm space-y-2" style={{ color: "var(--color-secondary)" }}>
          <li>1. Nhấn nút Share ở thanh Safari.</li>
          <li>2. Chọn Add to Home Screen.</li>
          <li>3. Mở app từ màn hình chính, rồi bật thông báo ở đây.</li>
        </ol>
      </>
    );
  } else if (supportState === "unsupported") {
    body = (
      <>
        <p className="text-sm font-semibold mb-1" style={{ color: "var(--color-primary)" }}>
          Trình duyệt này chưa nhận được thông báo
        </p>
        <p className="text-sm" style={{ color: "var(--color-secondary)" }}>
          Mở app bằng Chrome hoặc Edge, rồi bật thông báo lại.
        </p>
      </>
    );
  } else if (permission === "denied") {
    body = (
      <>
        <p className="text-sm font-semibold mb-2" style={{ color: "var(--color-accent-red)" }}>
          Thông báo đang bị chặn
        </p>
        <p className="text-sm" style={{ color: "var(--color-secondary)" }}>
          Trên Chrome: nhấn ổ khóa cạnh địa chỉ, chọn Notifications, rồi Allow. Quay lại app và mở mục này lần nữa.
        </p>
      </>
    );
  } else if (subscribed) {
    body = (
      <>
        <p className="text-sm font-semibold mb-1" style={{ color: "var(--color-accent-green)" }}>
          Đang bật
        </p>
        <p className="text-sm mb-4" style={{ color: "var(--color-secondary)" }}>
          Bạn nhận thông báo khi đơn SPX đổi trạng thái. Đơn GHN không tự cập nhật.
        </p>
        <button
          onClick={unsubscribe}
          disabled={loading}
          className="min-h-11 w-full rounded-xl text-sm font-semibold disabled:opacity-50"
          style={{
            background: "var(--color-card)",
            border: "1px solid var(--color-border)",
            color: "var(--color-secondary)",
            boxShadow: "var(--shadow-card)",
          }}
        >
          {loading ? "Đang tắt…" : "Tắt thông báo"}
        </button>
      </>
    );
  } else {
    body = (
      <>
        <p className="text-sm mb-4" style={{ color: "var(--color-secondary)" }}>
          Bật để nhận thông báo khi đơn SPX đổi trạng thái, kể cả lúc app đang đóng.
        </p>
        <button
          onClick={subscribe}
          disabled={loading}
          className="btn-3d min-h-11 w-full rounded-xl text-sm font-semibold disabled:opacity-50"
        >
          {loading ? "Đang bật…" : "Bật thông báo"}
        </button>
      </>
    );
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-end sm:items-center sm:justify-center" role="presentation">
      <button
        className="absolute inset-0"
        style={{ background: "rgba(15, 23, 42, 0.4)" }}
        onClick={onClose}
        aria-label="Đóng thông báo"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Thông báo"
        className="surface-float relative w-full rounded-t-3xl px-4 pt-3 slide-in-up sm:max-w-sm sm:rounded-3xl sm:fade-in-scale"
        style={{ paddingBottom: "calc(20px + env(safe-area-inset-bottom, 0px))" }}
      >
        <div
          className="mx-auto mb-3 h-1.5 w-10 rounded-full sm:hidden"
          style={{ background: "var(--color-border)" }}
        />
        <div className="flex items-center justify-between gap-3 mb-3">
          <h2 className="text-base font-bold" style={{ color: "var(--color-primary)" }}>
            Thông báo
          </h2>
          <button
            onClick={onClose}
            className="min-h-11 min-w-11 rounded-xl text-lg"
            style={{ color: "var(--color-muted)" }}
            aria-label="Đóng"
          >
            ×
          </button>
        </div>
        {body}
      </div>
    </div>
  );
}

function urlBase64ToUint8Array(base64String: string): ArrayBuffer {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray.buffer as ArrayBuffer;
}
