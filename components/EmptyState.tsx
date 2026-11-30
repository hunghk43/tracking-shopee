"use client";

interface CTAButton {
  label: string;
  onClick: () => void;
  variant?: "primary" | "secondary";
}

interface Props {
  illustration?: string;       // emoji or string
  headline: string;
  subtext?: string;
  cta?: CTAButton;
  secondaryCta?: CTAButton;
  className?: string;
}

export default function EmptyState({
  illustration = "📦",
  headline,
  subtext,
  cta,
  secondaryCta,
  className = "",
}: Props) {
  return (
    <div
      className={`flex flex-col items-center justify-center text-center py-16 px-4 fade-in ${className}`}
      role="status"
      aria-label={headline}
    >
      <div className="text-5xl mb-4 select-none" aria-hidden="true">
        {illustration}
      </div>
      <h3
        className="text-base font-semibold mb-1"
        style={{ color: "var(--color-secondary)" }}
      >
        {headline}
      </h3>
      {subtext && (
        <p
          className="text-sm max-w-xs leading-relaxed mb-6"
          style={{ color: "var(--color-muted)" }}
        >
          {subtext}
        </p>
      )}
      {(cta || secondaryCta) && (
        <div className="flex flex-col sm:flex-row gap-2.5 mt-2">
          {cta && (
            <button
              onClick={cta.onClick}
              className={`min-h-11 px-5 rounded-xl text-sm font-semibold ${cta.variant === "secondary" ? "" : "btn-3d"}`}
              style={
                cta.variant === "secondary"
                  ? {
                      background: "transparent",
                      border: "1px solid var(--color-border)",
                      color: "var(--color-secondary)",
                    }
                  : undefined
              }
            >
              {cta.label}
            </button>
          )}
          {secondaryCta && (
            <button
              onClick={secondaryCta.onClick}
              className="min-h-11 px-5 rounded-xl text-sm"
              style={{
                background: "transparent",
                border: "1px solid var(--color-border)",
                color: "var(--color-muted)",
              }}
            >
              {secondaryCta.label}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
