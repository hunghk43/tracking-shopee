"use client";

import AppIcon, { type AppIconName, type IconTone } from "@/components/AppIcon";
import {
  googleMapsUrl,
  osmEmbedUrl,
  type RouteSummary,
} from "@/lib/routeSummary";

interface Step {
  label: string;
  title: string;
  detail?: string;
  icon: AppIconName;
  tone: IconTone;
}

/**
 * Bảng lộ trình: điểm đi, hiện tại, điểm kế, và bản đồ khi có tọa độ.
 *
 * @param summary - Nhãn và ghim đã dựng từ kết quả tra cứu.
 * @returns Khối lộ trình trong panel chi tiết.
 */
export default function RouteBoard({ summary }: { summary: RouteSummary }) {
  const steps: Step[] = [
    {
      label: "Điểm đi",
      title: summary.fromTitle,
      detail: summary.fromDetail,
      icon: "pin",
      tone: "slate",
    },
    {
      label: "Hiện tại",
      title: summary.currentTitle,
      detail: summary.currentDetail,
      icon: "truck",
      tone: "shopee",
    },
    {
      label: "Điểm kế",
      title: summary.nextTitle,
      detail: summary.nextDetail,
      icon: "map",
      tone: "blue",
    },
  ];

  return (
    <section
      className="rounded-xl p-4"
      style={{
        background: "var(--color-card)",
        border: "1px solid var(--color-border)",
        boxShadow: "var(--shadow-card)",
      }}
      aria-label="Lộ trình đơn hàng"
    >
      <div className="flex items-center gap-2 mb-4">
        <AppIcon name="map" size="sm" tile tone="shopee" />
        <h3
          className="text-xs font-semibold uppercase tracking-wider"
          style={{ color: "var(--color-muted)" }}
        >
          Lộ trình
        </h3>
      </div>

      <div className="relative grid gap-4 sm:grid-cols-3">
        <div
          className="hidden sm:block absolute top-[11px] left-[16%] right-[16%] h-0.5 rounded-full"
          style={{
            background:
              "linear-gradient(90deg, #CBD5E1, var(--color-shopee), #93C5FD)",
          }}
        />
        {steps.map((step) => (
          <div key={step.label} className="relative flex gap-2.5 sm:flex-col sm:items-start sm:gap-2">
            <AppIcon name={step.icon} size="sm" tile tone={step.tone} />
            <div className="min-w-0">
              <div className="text-[11px] font-semibold uppercase tracking-wide" style={{ color: "var(--color-muted)" }}>
                {step.label}
              </div>
              <div className="text-sm font-semibold leading-snug" style={{ color: "var(--color-primary)" }}>
                {step.title}
              </div>
              {step.detail && (
                <div className="text-xs mt-0.5 leading-snug" style={{ color: "var(--color-muted)" }}>
                  {step.detail}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      {summary.pin && (
        <div className="mt-4">
          <iframe
            title="Bản đồ điểm mới nhất có tọa độ"
            src={osmEmbedUrl(summary.pin)}
            className="w-full h-44 rounded-xl border-0"
            style={{ border: "1px solid var(--color-border)" }}
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
          />
          <div className="mt-2 flex items-center justify-between gap-2">
            <span className="text-xs" style={{ color: "var(--color-muted)" }}>
              Ghim điểm mới nhất có tọa độ
            </span>
            <a
              href={googleMapsUrl(summary.pin)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs font-medium hover:opacity-80"
              style={{ color: "var(--color-accent-blue)" }}
            >
              <AppIcon name="map" size="xs" />
              Mở Maps
            </a>
          </div>
        </div>
      )}
    </section>
  );
}
