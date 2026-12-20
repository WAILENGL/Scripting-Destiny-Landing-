import React from "react";
import { Gift, Sparkles } from "lucide-react";

export interface SeasonalSale {
  id: "christmas_50" | "eoy_30";
  percent: number;
  label: string;
  endsAt: string;
}

/**
 * Mirrors backend seasonal schedule (ends 11:59 PM PST / UTC-8):
 * - Dec 20 – Dec 25, 2026 (11:59 PM PST): 50% OFF Christmas Sale
 * - Dec 26, 2026 – Jan 1, 2027 (11:59 PM PST): 30% OFF End-of-Year Sale
 */
export function getActiveSeasonalSale(now: Date = new Date()): SeasonalSale | null {
  const ts = now.getTime();
  const xmasStart = Date.parse("2026-12-20T00:00:00+08:00");
  const xmasEnd = Date.parse("2026-12-25T23:59:59-08:00");
  const eoyEnd = Date.parse("2027-01-01T23:59:59-08:00");
  if (ts >= xmasStart && ts <= xmasEnd) {
    return {
      id: "christmas_50",
      percent: 50,
      label: "Christmas Sale",
      endsAt: "2026-12-25T23:59:59-08:00",
    };
  }
  if (ts > xmasEnd && ts <= eoyEnd) {
    return {
      id: "eoy_30",
      percent: 30,
      label: "End-of-Year Sale",
      endsAt: "2027-01-01T23:59:59-08:00",
    };
  }
  return null;
}

const SNOW_FLAKES = Array.from({ length: 42 }, (_, i) => ({
  left: `${(i * 2.41 + (i % 5) * 1.13) % 98}%`,
  size: i % 6 === 0 ? 6.5 : i % 3 === 0 ? 4.5 : 3,
  duration: `${9 + (i % 8) * 1.9}s`,
  delay: `-${(i * 0.95) % 14}s`,
  opacity: i % 4 === 0 ? 0.72 : i % 2 === 0 ? 0.52 : 0.38,
  gold: i % 7 === 0,
  sway: i % 2 === 0 ? "sd-snow-fall-a" : "sd-snow-fall-b",
}));

/** Soft, visible luxury CSS snowfall overlay (active Dec 20 – Jan 1 only; respects reduced motion). */
export function HolidaySnow({ sale }: { sale?: SeasonalSale | null }) {
  const active = sale ?? getActiveSeasonalSale();
  if (!active) return null;

  return (
    <>
      <style>{`
        @keyframes sd-snow-fall-a {
          0% { transform: translate3d(0, -16px, 0); }
          33% { transform: translate3d(18px, 35vh, 0); }
          66% { transform: translate3d(-14px, 70vh, 0); }
          100% { transform: translate3d(10px, 106vh, 0); }
        }
        @keyframes sd-snow-fall-b {
          0% { transform: translate3d(0, -16px, 0); }
          33% { transform: translate3d(-16px, 35vh, 0); }
          66% { transform: translate3d(16px, 70vh, 0); }
          100% { transform: translate3d(-12px, 106vh, 0); }
        }
        .sd-snowflake {
          position: absolute;
          top: -16px;
          border-radius: 9999px;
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
        className="pointer-events-none fixed inset-0 z-30 overflow-hidden select-none"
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
              backgroundColor: f.gold ? "#ecd091" : "#ffffff",
              boxShadow: f.gold
                ? "0 0 8px rgba(223, 183, 108, 0.65)"
                : "0 0 7px rgba(255, 255, 255, 0.55)",
              animationName: f.sway,
              animationDuration: f.duration,
              animationDelay: f.delay,
            }}
          />
        ))}
      </div>
    </>
  );
}

/** Tasteful SVG Santa Hat perched on the top-left curve of the Christmas banner. */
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
        fill="#a92232"
        stroke="#dfb76c"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M21 37C24 25 32 19 42 18"
        stroke="#d64152"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <rect
        x="7"
        y="40"
        width="36"
        height="10"
        rx="5"
        fill="#f7f4ed"
        stroke="#dfb76c"
        strokeWidth="1.4"
      />
      <circle
        cx="55"
        cy="25"
        r="5.5"
        fill="#f7f4ed"
        stroke="#dfb76c"
        strokeWidth="1.4"
      />
    </svg>
  );
}

/** Organic curved evergreen flourish accents to soften the banner silhouette. */
function BotanicalFlourishSvg({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 180 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      <path
        d="M12 108C44 82 78 66 158 58"
        stroke="#dfb76c"
        strokeOpacity="0.28"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
      <path
        d="M26 94C30 78 44 68 62 66C52 78 42 89 26 94Z"
        fill="#228b57"
        fillOpacity="0.28"
      />
      <path
        d="M64 76C72 58 90 50 110 52C96 66 82 75 64 76Z"
        fill="#2ea56a"
        fillOpacity="0.22"
      />
      <path
        d="M52 84C68 88 86 92 104 86C88 79 70 78 52 84Z"
        fill="#1c6f46"
        fillOpacity="0.28"
      />
      <circle cx="96" cy="54" r="2.2" fill="#dfb76c" fillOpacity="0.55" />
      <circle cx="122" cy="60" r="1.8" fill="#dfb76c" fillOpacity="0.45" />
      <circle cx="72" cy="70" r="1.8" fill="#c93647" fillOpacity="0.65" />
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
        className={`relative rounded-2xl sm:rounded-full border px-5 py-3 flex flex-wrap items-center justify-between gap-3 shadow-lg ${
          isXmas
            ? "border-[#2e8555]/60 bg-gradient-to-r from-[#0e2d1f] via-[#133b28] to-[#0c261a]"
            : "border-brand-gold/45 bg-gradient-to-r from-[#1f1b13] via-[#191a21] to-[#131820]"
        }`}
      >
        <div className="flex items-center gap-2.5 text-xs">
          {isXmas ? (
            <SantaHatSvg className="w-6 h-6 -mt-0.5 shrink-0 -rotate-12" />
          ) : (
            <Sparkles className="w-4 h-4 text-brand-gold shrink-0" />
          )}
          <span className="text-[#f5f2eb]">
            <strong className="text-brand-gold">
              {isXmas ? "Christmas Sale · 50% Off" : "End-of-Year Sale · 30% Off"}
            </strong>{" "}
            —{" "}
            {isXmas
              ? "All prices automatically discounted — ends Dec 25 at 11:59 PM PST."
              : "All prices automatically discounted — ends Jan 1 at 11:59 PM PST."}
          </span>
        </div>
        <span
          className={`px-3.5 py-1 rounded-full text-[11px] font-bold uppercase tracking-widest shadow-sm ${
            isXmas
              ? "bg-[#a92232] text-[#f7f4ed] border border-brand-gold/65"
              : "bg-brand-gold text-bg-dark"
          }`}
        >
          {active.percent}% OFF APPLIED
        </span>
      </div>
    );
  }

  return (
    <div className="relative max-w-3xl mx-auto pt-8 sm:pt-9 pb-1">
      {/* Ambient soft glow behind the organic pill so it floats off the page */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute -inset-2 rounded-[3rem] blur-2xl opacity-45 ${
          isXmas
            ? "bg-gradient-to-r from-[#14532d]/60 via-[#dfb76c]/20 to-[#15803d]/50"
            : "bg-gradient-to-r from-[#dfb76c]/25 via-[#1e293b]/40 to-[#dfb76c]/20"
        }`}
      />

      {/* Santa Hat perched organically on the curved top-left shoulder (Dec 20–25) */}
      {isXmas && (
        <SantaHatSvg className="w-14 h-14 sm:w-16 sm:h-16 absolute top-1 left-2 sm:left-6 z-20 -rotate-12 drop-shadow-xl pointer-events-none" />
      )}

      {/* Prominent Christmas-Red Ribbon Badge breaking the top-right curve for contrast */}
      <div
        className={`absolute top-0 right-2 sm:right-5 z-20 rotate-3 px-5 py-2.5 sm:px-6 sm:py-3 rounded-2xl shadow-2xl border flex flex-col items-center justify-center leading-none ${
          isXmas
            ? "bg-gradient-to-br from-[#9c1d2b] via-[#be2637] to-[#861724] text-[#f7f4ed] border-brand-gold/85"
            : "bg-brand-gold text-bg-dark border-[#f7f4ed]/40"
        }`}
      >
        <span className="font-display text-xl sm:text-[1.75rem] font-bold tracking-tight whitespace-nowrap">
          {active.percent}% OFF
        </span>
        <span
          className={`text-[9.5px] sm:text-[10.5px] font-extrabold uppercase tracking-[0.22em] mt-1 ${
            isXmas ? "text-[#f3dfb0]" : "text-bg-dark/80"
          }`}
        >
          SALE
        </span>
      </div>

      {/* Organic Curved Capsule Banner (distinct from the sharp rectangular product cards below) */}
      <div
        className={`relative overflow-hidden rounded-[2rem] sm:rounded-[3.25rem] border px-7 pt-9 pb-7 sm:px-11 sm:pt-9 sm:pb-8 text-center shadow-2xl ${
          isXmas
            ? "border-[#2e8555]/65 bg-gradient-to-br from-[#0e2d1f] via-[#133b28] to-[#0a2117]"
            : "border-brand-gold/50 bg-gradient-to-br from-[#1f1b13] via-[#191a21] to-[#131820]"
        }`}
      >
        {/* Subtle organic botanical corner flourishes */}
        {isXmas && (
          <>
            <BotanicalFlourishSvg className="pointer-events-none absolute -bottom-3 -left-4 w-40 h-28 opacity-80" />
            <BotanicalFlourishSvg className="pointer-events-none absolute -bottom-3 -right-4 w-40 h-28 opacity-80 -scale-x-100" />
          </>
        )}

        <div className="relative z-10 max-w-xl mx-auto space-y-2">
          <div className="inline-flex items-center justify-center gap-2 text-[11px] font-bold uppercase tracking-[0.18em] text-brand-gold">
            {isXmas ? (
              <Gift className="w-3.5 h-3.5 text-emerald-300" />
            ) : (
              <Sparkles className="w-3.5 h-3.5 text-brand-gold" />
            )}
            <span>
              {isXmas
                ? "Christmas Sale · Dec 20 – Dec 25"
                : "End-of-Year 2027 Clarity Sale · Dec 26 – Jan 1"}
            </span>
          </div>

          <h2 className="font-display text-2xl sm:text-[1.85rem] font-normal text-[#f7f4ed] leading-snug">
            {isXmas
              ? "50% Off All Readings, 2027 Forecasts & Bundles"
              : "30% Off All Readings, 2027 Forecasts & Bundles"}
          </h2>

          <p className="text-xs sm:text-[13.5px] text-[#d0dbd4] leading-relaxed">
            {isXmas
              ? "Looking for a meaningful last-minute gift with zero shipping deadlines? Order for yourself or schedule a Christmas morning 8:00 AM gift delivery. Offer ends Dec 25 at 11:59 PM PST."
              : "Step into 2027 with clarity — every Life Strategy Blueprint, 2027 Annual Forecast, and Bundle is automatically 30% off. Offer ends Jan 1 at 11:59 PM PST."}
          </p>
        </div>
      </div>
    </div>
  );
}
