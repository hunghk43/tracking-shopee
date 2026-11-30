"use client";

import type { TrackingStats, FilterMode } from "@/types";
import AppIcon, { type AppIconName, type IconTone } from "./AppIcon";

interface Props {
  stats: TrackingStats;
  filter: FilterMode;
  onFilter: (f: FilterMode) => void;
}

interface CardConfig {
  key: FilterMode;
  label: string;
  field: keyof TrackingStats | null;
  icon: AppIconName;
  tone: Exclude<IconTone, "inherit">;
  accentColor: string;
  bgActive: string;
  borderActive: string;
  trendLabel: string;
}

const CARDS: CardConfig[] = [
  {
    key: "all",
    label: "Tất cả",
    field: "total",
    icon: "package",
    tone: "slate",
    accentColor: "#374151",
    bgActive: "#F9FAFB",
    borderActive: "#374151",
    trendLabel: "đơn",
  },
  {
    key: "intransit",
    label: "Đang vận chuyển",
    field: "in_transit",
    icon: "truck",
    tone: "blue",
    accentColor: "#2563EB",
    bgActive: "#EFF6FF",
    borderActive: "#2563EB",
    trendLabel: "đang di chuyển",
  },
  {
    key: "delivered",
    label: "Đã giao",
    field: "delivered",
    icon: "check",
    tone: "green",
    accentColor: "#16A34A",
    bgActive: "#F0FDF4",
    borderActive: "#16A34A",
    trendLabel: "đã nhận hàng",
  },
  {
    key: "returned",
    label: "Hoàn hàng",
    field: "returned",
    icon: "return",
    tone: "yellow",
    accentColor: "#D97706",
    bgActive: "#FFFBEB",
    borderActive: "#D97706",
    trendLabel: "đang hoàn",
  },
  {
    key: "cancelled",
    label: "Đã hủy",
    field: "cancelled",
    icon: "cancel",
    tone: "red",
    accentColor: "#DC2626",
    bgActive: "#FEF2F2",
    borderActive: "#DC2626",
    trendLabel: "bị hủy",
  },
];

export default function StatsBar({ stats, filter, onFilter }: Props) {
  const getCount = (card: CardConfig) => {
    if (card.field) return stats[card.field] as number;
    return 0;
  };

  return (
    <div
      className="flex gap-2 overflow-x-auto chip-scroll snap-x snap-mandatory pb-0.5 sm:grid sm:grid-cols-2 sm:overflow-visible sm:pb-0 md:grid-cols-3 xl:grid-cols-5 sm:gap-3"
      role="group"
      aria-label="Bộ lọc theo trạng thái"
    >
      {CARDS.map((card) => {
        const count = getCount(card);
        const isActive = filter === card.key;

        return (
          <button
            key={card.key}
            onClick={() => onFilter(card.key)}
            aria-pressed={isActive}
            aria-label={`${card.label}: ${count} đơn`}
            className={`stat-card relative snap-start shrink-0 min-h-11 rounded-xl text-left cursor-pointer overflow-hidden sm:min-w-0 ${isActive ? "is-active" : ""}`}
            style={{
              background: isActive ? card.bgActive : "var(--color-card)",
              border: `1.5px solid ${isActive ? card.borderActive : "var(--color-border)"}`,
              boxShadow: isActive
                ? `0 10px 22px ${card.accentColor}33, var(--shadow-card)`
                : undefined,
            }}
          >
            {isActive && (
              <span
                className="absolute top-2 right-2 w-2 h-2 rounded-full pulse-dot"
                style={{ background: card.accentColor }}
              />
            )}

            <span className="flex sm:hidden items-center gap-2 px-3 py-2.5 pr-5">
              <AppIcon name={card.icon} size="sm" tile tone={card.tone} />
              <span
                className="text-lg font-bold leading-none tabular-nums"
                style={{ color: isActive ? card.accentColor : "var(--color-primary)" }}
              >
                {count}
              </span>
              <span
                className="text-xs font-medium whitespace-nowrap"
                style={{ color: isActive ? card.accentColor : "var(--color-muted)" }}
              >
                {card.label}
              </span>
            </span>

            <span className="hidden sm:block p-4">
              <AppIcon name={card.icon} size="md" tile tone={card.tone} className="mb-3" />
              <span
                className="block text-2xl font-bold leading-none mb-1 tabular-nums"
                style={{ color: isActive ? card.accentColor : "var(--color-primary)" }}
              >
                {count}
              </span>
              <span
                className="block text-xs font-medium"
                style={{ color: isActive ? card.accentColor : "var(--color-muted)" }}
              >
                {card.label}
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
