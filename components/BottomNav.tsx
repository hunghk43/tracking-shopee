"use client";

import AppIcon, { type AppIconName, type IconTone } from "./AppIcon";

interface NavItem {
  icon: AppIconName;
  label: string;
  action: () => void;
  active?: boolean;
  badge?: number;
  tone: Exclude<IconTone, "inherit">;
}

interface Props {
  onOpenTrackings: () => void;
  onOpenQuickTrack: () => void;
  onOpenAdd: () => void;
  onOpenNotifications?: () => void;
  onOpenSettings: () => void;
  onOpenAdmin?: () => void;
  isAdmin?: boolean;
  activeTab?: "trackings" | "quicktrack" | "add" | "notifications" | "settings" | "admin";
  notificationBadge?: number;
}

export default function BottomNav({
  onOpenTrackings,
  onOpenQuickTrack,
  onOpenAdd,
  onOpenNotifications,
  onOpenSettings,
  onOpenAdmin,
  isAdmin = false,
  activeTab = "trackings",
  notificationBadge = 0,
}: Props) {
  const items: NavItem[] = [
    { icon: "package", label: "Đơn hàng", action: onOpenTrackings, active: activeTab === "trackings", tone: "blue" },
    { icon: "search", label: "Tra nhanh", action: onOpenQuickTrack, active: activeTab === "quicktrack", tone: "blue" },
    { icon: "plus", label: "Thêm", action: onOpenAdd, active: false, tone: "shopee" },
    {
      icon: "bell",
      label: "Thông báo",
      action: onOpenNotifications ?? (() => {}),
      active: activeTab === "notifications",
      badge: notificationBadge,
      tone: "blue",
    },
    { icon: "settings", label: "Cài đặt", action: onOpenSettings, active: activeTab === "settings", tone: "slate" },
    ...(isAdmin
      ? [{ icon: "shield" as const, label: "Admin", action: onOpenAdmin ?? (() => {}), active: activeTab === "admin", tone: "orange" as const }]
      : []),
  ];

  return (
    <nav
      className="dock fixed bottom-0 left-0 right-0 z-30 sm:hidden"
      style={{
        borderTop: "1px solid var(--color-border)",
        paddingBottom: "env(safe-area-inset-bottom, 0px)",
      }}
      aria-label="Điều hướng chính"
    >
      <div className="flex items-center justify-around px-2 py-2">
        {items.map((item) => (
          <button
            key={item.label}
            onClick={item.action}
            className={`relative flex flex-1 flex-col items-center justify-center gap-0.5 px-1 py-1.5 min-h-11 rounded-xl transition-all duration-150 ${item.active ? "dock-pill" : ""}`}
            style={{
              color: item.label === "Admin"
                ? (item.active ? "var(--color-shopee)" : "rgba(251,146,60,0.7)")
                : (item.active ? "var(--color-accent-blue)" : "var(--color-muted)"),
              background: item.label === "Admin"
                ? (item.active ? "rgba(251,146,60,0.12)" : "transparent")
                : (item.active ? "#fff" : "transparent"),
            }}
            aria-label={item.label}
            aria-current={item.active ? "page" : undefined}
          >
            <AppIcon
              name={item.icon}
              size="sm"
              tile={item.active || item.label === "Thêm"}
              tone={item.active || item.label === "Thêm" ? item.tone : "inherit"}
            />
            <span className="text-[10px] font-medium leading-none">{item.label}</span>
            {item.badge != null && item.badge > 0 && (
              <span
                className="absolute top-0.5 right-1.5 w-4 h-4 rounded-full flex items-center justify-center text-[9px] font-bold"
                style={{ background: "var(--color-accent-red)", color: "#fff" }}
              >
                {item.badge > 9 ? "9+" : item.badge}
              </span>
            )}
          </button>
        ))}
      </div>
    </nav>
  );
}
