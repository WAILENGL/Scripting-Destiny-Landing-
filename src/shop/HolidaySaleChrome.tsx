import React from "react";
import { Gift, Sparkles } from "lucide-react";

export interface SeasonalSale {
  id: "christmas_50" | "eoy_30";
  percent: number;
  label: string;
  endsAt: string;
}

/**
 * Mirrors backend SGT (UTC+8) seasonal schedule:
 * - Dec 20 – Dec 25, 2026: 50% OFF Christmas Sale
 * - Dec 26, 2026 – Jan 1, 2027: 30% OFF End-of-Year Sale
 */
export function getActiveSeasonalSale(now: Date = new Date()): SeasonalSale | null {
  const ts = now.getTime();
  const xmasStart = Date.parse("2026-12-20T00:00:00+08:00");
  const xmasEnd = Date.parse("2026-12-25T23:59:59+08:00");
  const eoyEnd = Date.parse("2027-01-01T23:59:59+08:00");
  if (ts >= xmasStart && ts <= xmasEnd) {
    return {
      id: "christmas_50",
      percent: 50,
      label: "Christmas Sale",
      endsAt: "2026-12-25T23:59:59+08:00",
    };
  }
  if (ts > xmasEnd && ts <= eoyEnd) {
    return {
      id: "eoy_30",
      percent: 30,
      label: "End-of-Year Sale",
      endsAt: "2027-01-01T23:59:59+08:00",
    };
  }
  return null;
}

const SNOW_FLAKES = Array.from({ length: 24 }, (_, i) => ({
  left: `${(i * 4.3 + (i % 3) * 1.7) % 98}%`,
  size: i % 4 === 0 ? 5 : i % 2 === 0 ? 3.5 : 2.5,
  duration: `${10 + (i % 7) * 2.4}s`,
  delay: `-${(i * 1.3) % 14}s`,
  opacity: i % 3 === 0 ? 0.30 : 0.17,
  gold: i % 5 === 0,
}));

/** Ultra-light, luxury-subtle CSS snowfall overlay (active Dec 20 – Jan 1 only; respects reduced motion). */
export function HolidaySnow({ sale }: { sale?: SeasonalSale | null }) {
  const active = sale ?? getActiveSeasonalSale();
  if (!active) return null;

  return (
    <>
      <style>{`
        @keyframes sd-snow-fall {
          0% { transform: translate3d(0, -12px, 0); }
          50% { transform: translate3d(14px, 50vh, 0); }
          100% { transform: translate3d(-10px, 105vh, 0); }
        }
        .sd-snowflake {
          position: absolute;
          top: -12px;
          border-radius: 9999px;
          animation-name: sd-snow-fall;
          animation-timing-function: linear;
          animation-iteration-count: infinite;
          will-change: transform;
        }
        @media (prefers-reduced-motion: reduce) {
          .sd-snowflake { display: none; }
        }
      `}</style>
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-10 overflow-hidden select-none"
      >
        {SNOW_FLAKES.map((f, idx) => (
          <span
            key={idx}
            className="sd-snowflake"
            style={{
              left: f.left,
              width: `${f.size}px`,
              height: `${f.size}px`,
              opacity: f.opacity,
              backgroundColor: f.gold ? "#dfb76c" : "#f5f2eb",
              animationDuration: f.duration,
              animationDelay: f.delay,
            }}
          />
        ))}
      </div>
    </>
  );
}

/** Tasteful SVG Santa Hat perched on the top-left corner of the Christmas banner. */
function SantaHatSvg({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      <path
        d="M11 43C14 23 28 11 45 14C50 15 54 19 55 24C47 20 39 23 36 31C35 35 36 39 39 43H11Z"
        fill="#9f1d2c"
        stroke="#dfb76c"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M21 37C24 25 32 19 42 18"
        stroke="#c93647"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <rect
        x="7"
        y="40"
        width="36"
        height="10"
        rx="5"
        fill="#f5f2eb"
        stroke="#dfb76c"
        strokeWidth="1.4"
      />
      <circle
        cx="55"
        cy="25"
        r="5.5"
        fill="#f5f2eb"
        stroke="#dfb76c"
        strokeWidth="1.4"
      />
    </svg>
  );
}

export function HolidaySaleBanner({
  sale,
  compact = false,
}: {
  sale?: SeasonalSale | null;
  compact?: boolean;
}) {
  const active = sale ?? getActiveSeasonalSale();
  if (!active) return null;

  const isXmas = active.id === "christmas_50";

  if (compact) {
    return (
      <div
        className={`relative rounded-sm border px-4 py-3 flex flex-wrap items-center justify-between gap-3 ${
          isXmas
            ? "border-[#7a2431] bg-gradient-to-r from-[#241216] via-[#1a1b22] to-[#13221c]"
            : "border-brand-gold/45 bg-brand-gold/10"
        }`}
      >
        <div className="flex items-center gap-2.5 text-xs">
          {isXmas ? (
            <SantaHatSvg className="w-6 h-6 -mt-0.5 shrink-0 -rotate-12" />
          ) : (
            <Sparkles className="w-4 h-4 text-brand-gold shrink-0" />
          )}
          <span className="text-text-main">
            <strong className="text-brand-gold">
              {isXmas ? "Christmas Sale · 50% Off" : "End-of-Year Sale · 30% Off"}
            </strong>{" "}
            —{" "}
            {isXmas
              ? "All prices automatically discounted through Dec 25 (reduces to 30% off Dec 26 – Jan 1)."
              : "All prices automatically discounted through Jan 1."}
          </span>
        </div>
        <span
          className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-widest ${
            isXmas
              ? "bg-[#9f1d2c] text-[#f5f2eb] border border-brand-gold/50"
              : "bg-brand-gold text-bg-dark"
          }`}
        >
          {active.percent}% OFF APPLIED
        </span>
      </div>
    );
  }

  return (
    <div className="relative pt-4">
      {isXmas && (
        <SantaHatSvg className="w-12 h-12 sm:w-14 sm:h-14 absolute -top-2 -left-2 sm:-left-3 z-20 -rotate-12 drop-shadow-lg pointer-events-none" />
      )}

      <div
        className={`relative overflow-hidden rounded-sm border px-6 py-5 sm:px-8 sm:py-6 shadow-2xl ${
          isXmas
            ? "border-[#8c2b39]/70 bg-gradient-to-br from-[#231216] via-[#191a21] to-[#11201a]"
            : "border-brand-gold/50 bg-gradient-to-br from-[#1f1b13] via-[#191a21] to-[#131820]"
        }`}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-0 right-0 w-36 h-36 overflow-hidden"
        >
          <div
            className={`absolute top-6 -right-10 w-44 py-1.5 text-center text-[10.5px] font-extrabold tracking-[0.18em] uppercase rotate-45 shadow-lg border-y ${
              isXmas
                ? "bg-[#9f1d2c] text-[#f5f2eb] border-brand-gold/70"
                : "bg-brand-gold text-bg-dark border-bg-dark/20"
            }`}
          >
            {active.percent}% OFF SALE
          </div>
        </div>

        <div className="relative z-10 pr-16 sm:pr-28 space-y-2">
          <div className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.16em] text-brand-gold">
            {isXmas ? (
              <Gift className="w-3.5 h-3.5 text-emerald-400" />
            ) : (
              <Sparkles className="w-3.5 h-3.5 text-brand-gold" />
            )}
            <span>
              {isXmas
                ? "Christmas Sale · Dec 20 – Dec 25"
                : "End-of-Year 2027 Clarity Sale · Dec 26 – Jan 1"}
            </span>
          </div>

          <h2 className="font-display text-2xl sm:text-3xl font-normal text-[#f5f2eb] leading-snug">
            {isXmas
              ? "50% Off All Readings, 2027 Forecasts & Bundles"
              : "30% Off All Readings, 2027 Forecasts & Bundles"}
          </h2>

          <p className="text-xs sm:text-sm text-[#c7c2b8] leading-relaxed max-w-2xl">
            {isXmas
              ? "Looking for a meaningful last-minute gift with zero shipping deadlines? Order for yourself or schedule a Christmas morning 8:00 AM gift delivery. Prices automatically adjust to 30% off from Dec 26 – Jan 1."
              : "Step into 2027 with clarity — every Life Strategy Blueprint, 2027 Annual Forecast, and Bundle is automatically 30% off through January 1."}
          </p>
        </div>
      </div>
    </div>
  );
}
