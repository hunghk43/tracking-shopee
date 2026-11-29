"use client";

import { useEffect, useRef, useState } from "react";
import type { GhnVerifyPayload } from "@/types";
import { GHN_TURNSTILE_SITE_KEY, normalizeGhnPhone } from "@/lib/ghn-phone";

interface TurnstileApi {
  render: (el: HTMLElement, options: Record<string, unknown>) => string;
  remove: (widgetId: string) => void;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

let turnstilePromise: Promise<void> | null = null;

function loadTurnstile(): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  if (window.turnstile) return Promise.resolve();
  if (turnstilePromise) return turnstilePromise;
  turnstilePromise = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      turnstilePromise = null;
      reject(new Error("load"));
    };
    document.head.appendChild(script);
  });
  return turnstilePromise;
}

function TurnstileBox({
  resetKey,
  onToken,
}: {
  resetKey: number;
  onToken: (token: string) => void;
}) {
  const holderRef = useRef<HTMLDivElement>(null);
  const onTokenRef = useRef(onToken);
  const [widgetError, setWidgetError] = useState("");
  onTokenRef.current = onToken;

  useEffect(() => {
    let cancelled = false;
    let widgetId = "";
    setWidgetError("");
    onTokenRef.current("");

    loadTurnstile()
      .then(() => {
        if (cancelled || !holderRef.current || !window.turnstile) return;
        widgetId = window.turnstile.render(holderRef.current, {
          sitekey: GHN_TURNSTILE_SITE_KEY,
          theme: "light",
          size: "normal",
          language: "vi",
          action: "tracking",
          appearance: "always",
          callback: (token: string) => onTokenRef.current(token),
          "expired-callback": () => onTokenRef.current(""),
          "error-callback": () => {
            onTokenRef.current("");
            setWidgetError(
              "Không xác minh được trên trang này. GHN có thể chỉ chấp nhận captcha tại donhang.ghn.vn.",
            );
          },
        });
      })
      .catch(() => {
        if (!cancelled) setWidgetError("Không tải được captcha. Kiểm tra mạng rồi thử lại.");
      });

    return () => {
      cancelled = true;
      if (widgetId && window.turnstile) window.turnstile.remove(widgetId);
    };
  }, [resetKey]);

  return (
    <div>
      <div ref={holderRef} className="min-h-[65px]" />
      {widgetError && (
        <p className="text-xs mt-1.5" style={{ color: "var(--color-accent-red)" }}>
          {widgetError}
        </p>
      )}
    </div>
  );
}

export function GhnPhoneCaptchaFields({
  phone,
  onPhoneChange,
  onToken,
  resetKey,
  showPhone,
}: {
  phone: string;
  onPhoneChange: (value: string) => void;
  onToken: (token: string) => void;
  resetKey: number;
  showPhone: boolean;
}) {
  return (
    <div className="space-y-3">
      {showPhone && (
        <div>
          <label
            className="text-xs font-medium uppercase tracking-wider mb-2 block"
            style={{ color: "var(--color-muted)" }}
          >
            Số điện thoại người gửi / người nhận *
          </label>
          <input
            type="tel"
            inputMode="numeric"
            value={phone}
            onChange={(e) => onPhoneChange(e.target.value)}
            placeholder="Nhập số điện thoại hoặc 4 số cuối"
            autoComplete="tel"
            className="w-full rounded-xl px-4 py-3 text-sm focus:outline-none"
            style={{
              background: "var(--color-bg)",
              border: "1px solid var(--color-border)",
              color: "var(--color-primary)",
            }}
          />
          <p className="text-xs mt-1.5" style={{ color: "var(--color-muted)" }}>
            GHN yêu cầu số trên đơn để xem hành trình. App chỉ lưu mã băm, không lưu số gốc.
          </p>
        </div>
      )}
      <TurnstileBox resetKey={resetKey} onToken={onToken} />
    </div>
  );
}

export function ghnFieldsReady(showPhone: boolean, phone: string, token: string): boolean {
  if (!token) return false;
  if (showPhone && !normalizeGhnPhone(phone)) return false;
  return true;
}

export function GhnVerifyPrompt({
  mode,
  message,
  loading,
  onSubmit,
}: {
  mode: "phone" | "captcha";
  message?: string;
  loading?: boolean;
  onSubmit: (payload: GhnVerifyPayload) => void;
}) {
  const [phone, setPhone] = useState("");
  const [token, setToken] = useState("");
  const [resetKey, setResetKey] = useState(0);
  const showPhone = mode === "phone";
  const ready = ghnFieldsReady(showPhone, phone, token);

  return (
    <div
      className="rounded-xl p-4 space-y-3"
      style={{ background: "var(--color-card)", border: "1px solid var(--color-border)" }}
    >
      <div>
        <p className="text-sm font-semibold" style={{ color: "var(--color-primary)" }}>
          Xác minh đơn GHN
        </p>
        <p className="text-xs mt-1" style={{ color: "var(--color-muted)" }}>
          {message ||
            (showPhone
              ? "Nhập số điện thoại trên đơn, rồi hoàn tất ô xác minh."
              : "Phiên xác minh đã hết hạn. Hoàn tất ô bên dưới để cập nhật hành trình.")}
        </p>
      </div>
      <GhnPhoneCaptchaFields
        phone={phone}
        onPhoneChange={setPhone}
        onToken={setToken}
        resetKey={resetKey}
        showPhone={showPhone}
      />
      <button
        type="button"
        disabled={loading || !ready}
        onClick={() => {
          onSubmit({
            phone: showPhone ? phone : undefined,
            captchaToken: token,
          });
          setToken("");
          setResetKey((key) => key + 1);
        }}
        className="w-full py-2.5 rounded-xl text-sm font-semibold disabled:opacity-40"
        style={{ background: "var(--color-accent-blue)", color: "#fff" }}
      >
        {loading ? "Đang tra cứu..." : "Xác minh và tra cứu"}
      </button>
    </div>
  );
}
