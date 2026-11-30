"use client";

export type AppIconName =
  | "package"
  | "truck"
  | "check"
  | "return"
  | "cancel"
  | "search"
  | "plus"
  | "bell"
  | "settings"
  | "shield"
  | "refresh"
  | "note"
  | "trash"
  | "pin"
  | "map"
  | "copy"
  | "warning"
  | "clock"
  | "eye"
  | "eyeOff"
  | "arrowLeft"
  | "clipboard"
  | "logout";

export type IconTone =
  | "shopee"
  | "blue"
  | "green"
  | "yellow"
  | "red"
  | "slate"
  | "orange"
  | "inherit";

type IconSize = "xs" | "sm" | "md" | "lg";

interface Props {
  name: AppIconName;
  size?: IconSize;
  /** Khối nổi có sáng trên và bóng đổ. */
  tile?: boolean;
  tone?: IconTone;
  className?: string;
}

const TILE: Record<
  Exclude<IconTone, "inherit">,
  { from: string; to: string }
> = {
  shopee: { from: "#FF8A6A", to: "#E03E1F" },
  blue: { from: "#7CB6FF", to: "#1D4ED8" },
  green: { from: "#6EE7A8", to: "#15803D" },
  yellow: { from: "#FCD34D", to: "#C2410C" },
  red: { from: "#FCA5A5", to: "#B91C1C" },
  slate: { from: "#CBD5E1", to: "#475569" },
  orange: { from: "#FDBA74", to: "#C2410C" },
};

const SIZE: Record<IconSize, { box: number; glyph: number }> = {
  xs: { box: 16, glyph: 12 },
  sm: { box: 22, glyph: 14 },
  md: { box: 36, glyph: 18 },
  lg: { box: 56, glyph: 28 },
};

/**
 * Icon nét dùng chung cho app.
 *
 * @param name - Tên icon.
 * @param size - Cỡ ô hoặc nét.
 * @returns SVG một màu, màu lấy từ currentColor.
 */
function Glyph({ name, size }: { name: AppIconName; size: number }) {
  const common = {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.75,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true as const,
  };

  switch (name) {
    case "package":
      return (
        <svg {...common}>
          <path d="M12 3.5 20.5 8v8L12 20.5 3.5 16V8L12 3.5Z" />
          <path d="M12 12.5 20.5 8" />
          <path d="M12 12.5 3.5 8" />
          <path d="M12 12.5V20.5" />
        </svg>
      );
    case "truck":
      return (
        <svg {...common}>
          <path d="M3 7.5h11v8H3v-8Z" />
          <path d="M14 11h4.2L21 14.2V15.5h-7" />
          <circle cx="7.5" cy="17.5" r="1.6" />
          <circle cx="17" cy="17.5" r="1.6" />
        </svg>
      );
    case "check":
      return (
        <svg {...common}>
          <path d="M5 12.5 9.5 17 19 7.5" />
        </svg>
      );
    case "return":
      return (
        <svg {...common}>
          <path d="M8 8H5.5A3.5 3.5 0 0 0 9 16h9" />
          <path d="M8 5 4.5 8 8 11" />
        </svg>
      );
    case "cancel":
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="8" />
          <path d="M9 9l6 6M15 9l-6 6" />
        </svg>
      );
    case "search":
      return (
        <svg {...common}>
          <circle cx="11" cy="11" r="6.5" />
          <path d="M16 16.5 20 20.5" />
        </svg>
      );
    case "plus":
      return (
        <svg {...common}>
          <path d="M12 6v12M6 12h12" />
        </svg>
      );
    case "bell":
      return (
        <svg {...common}>
          <path d="M6 16.5h12l-1.2-2V11a4.8 4.8 0 0 0-9.6 0v3.5L6 16.5Z" />
          <path d="M10 16.5a2 2 0 0 0 4 0" />
        </svg>
      );
    case "settings":
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="3" />
          <path d="M12 3.5v2.2M12 18.3v2.2M3.5 12h2.2M18.3 12h2.2M6 6l1.6 1.6M16.4 16.4 18 18M18 6l-1.6 1.6M7.6 16.4 6 18" />
        </svg>
      );
    case "shield":
      return (
        <svg {...common}>
          <path d="M12 3.5 19 6.5v5.2c0 4.2-2.8 7.2-7 8.8-4.2-1.6-7-4.6-7-8.8V6.5L12 3.5Z" />
          <path d="M9 12.2 11 14.2 15.2 10" />
        </svg>
      );
    case "refresh":
      return (
        <svg {...common}>
          <path d="M19 12a7 7 0 0 1-12 5" />
          <path d="M5 12a7 7 0 0 1 12-5" />
          <path d="M16 4.5h3V7.5" />
          <path d="M8 19.5H5V16.5" />
        </svg>
      );
    case "note":
      return (
        <svg {...common}>
          <path d="M5 5.5h10.5L19 9v9.5H5V5.5Z" />
          <path d="M15 5.5V9h4" />
          <path d="M8 13h6M8 16h4" />
        </svg>
      );
    case "trash":
      return (
        <svg {...common}>
          <path d="M5 7.5h14" />
          <path d="M9.5 7.5V5.5h5v2" />
          <path d="M7.5 7.5l.7 11h7.6l.7-11" />
        </svg>
      );
    case "pin":
      return (
        <svg {...common}>
          <path d="M12 21s6-5.2 6-10a6 6 0 1 0-12 0c0 4.8 6 10 6 10Z" />
          <circle cx="12" cy="11" r="2" />
        </svg>
      );
    case "map":
      return (
        <svg {...common}>
          <path d="M9 5.5 3.5 7.5v11L9 16.5l6 2 5.5-2v-11L15 7.5 9 5.5Z" />
          <path d="M9 5.5v11M15 7.5v11" />
        </svg>
      );
    case "copy":
      return (
        <svg {...common}>
          <rect x="8" y="8" width="11" height="11" rx="2" />
          <path d="M6 16H5.5A1.5 1.5 0 0 1 4 14.5v-9A1.5 1.5 0 0 1 5.5 4h9A1.5 1.5 0 0 1 16 5.5V6" />
        </svg>
      );
    case "warning":
      return (
        <svg {...common}>
          <path d="M12 4.5 20.5 19H3.5L12 4.5Z" />
          <path d="M12 10v4.5" />
          <path d="M12 17.2h.01" />
        </svg>
      );
    case "clock":
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="8" />
          <path d="M12 8v4.5l3 2" />
        </svg>
      );
    case "eye":
      return (
        <svg {...common}>
          <path d="M2.5 12S6 6.5 12 6.5 21.5 12 21.5 12 18 17.5 12 17.5 2.5 12 2.5 12Z" />
          <circle cx="12" cy="12" r="2.5" />
        </svg>
      );
    case "eyeOff":
      return (
        <svg {...common}>
          <path d="M4 5.5 20 18.5" />
          <path d="M9.2 6.8A9 9 0 0 1 12 6.5c6 0 9.5 5.5 9.5 5.5a16 16 0 0 1-3.2 3.6" />
          <path d="M6.2 8.4C4 10 2.5 12 2.5 12S6 17.5 12 17.5a9 9 0 0 0 3.2-.6" />
        </svg>
      );
    case "arrowLeft":
      return (
        <svg {...common}>
          <path d="M15 6 9 12l6 6" />
        </svg>
      );
    case "clipboard":
      return (
        <svg {...common}>
          <rect x="6" y="5.5" width="12" height="14" rx="2" />
          <path d="M9 5.5V4.8A1.3 1.3 0 0 1 10.3 3.5h3.4A1.3 1.3 0 0 1 15 4.8v.7" />
          <path d="M9 11h6M9 14.5h4" />
        </svg>
      );
    case "logout":
      return (
        <svg {...common}>
          <path d="M10 7V5.5A1.5 1.5 0 0 1 11.5 4h6A1.5 1.5 0 0 1 19 5.5v13a1.5 1.5 0 0 1-1.5 1.5h-6A1.5 1.5 0 0 1 10 18.5V17" />
          <path d="M4 12h10" />
          <path d="M7 9 4 12l3 3" />
        </svg>
      );
    default:
      return null;
  }
}

/**
 * Icon ứng dụng. Bật tile để có khối nổi, sáng trên và bóng đổ.
 *
 * @param props.name - Icon cần vẽ.
 * @param props.size - xs trong dòng chữ, sm trên nút, md thống kê, lg trạng thái trống.
 * @param props.tile - true thì bọc nền gradient.
 * @param props.tone - Màu khối, hoặc inherit để ăn màu chữ cha.
 * @returns Phần tử icon.
 */
export default function AppIcon({
  name,
  size = "sm",
  tile = false,
  tone = "inherit",
  className = "",
}: Props) {
  const dim = SIZE[size];

  if (!tile || tone === "inherit") {
    return (
      <span
        className={`icon-glyph ${className}`}
        style={{ width: dim.glyph, height: dim.glyph }}
      >
        <Glyph name={name} size={dim.glyph} />
      </span>
    );
  }

  const paint = TILE[tone];
  return (
    <span
      className={`icon-tile ${className}`}
      style={{
        width: dim.box,
        height: dim.box,
        background: `linear-gradient(160deg, ${paint.from} 0%, ${paint.to} 100%)`,
      }}
    >
      <Glyph name={name} size={dim.glyph} />
    </span>
  );
}
