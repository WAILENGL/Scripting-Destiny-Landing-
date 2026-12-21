import React from "react";
import { Gift, Sparkles } from "lucide-react";
import christmasBannerImg from "@/assets/christmas-sale-banner.webp";
import eoyBannerImg from "@/assets/eoy-sale-banner.webp";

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
  const bgImg = isXmas ? christmasBannerImg : eoyBannerImg;

  if (compact) {
    return (
      <div
        className={`relative overflow-hidden rounded-2xl border px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 shadow-xl ${
          isXmas ? "border-brand-gold/45" : "border-brand-gold/40"
        }`}
      >
        <img
          src={bgImg}
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 w-full h-full object-cover object-center"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#071911]/85 via-[#071911]/75 to-[#071911]/85"
          style={
            !isXmas
              ? {
                  background:
                    "linear-gradient(90deg, rgba(10,13,20,0.88) 0%, rgba(10,13,20,0.74) 50%, rgba(10,13,20,0.88) 100%)",
                }
              : undefined
          }
        />

        <div className="relative z-10 flex items-center gap-2.5 text-xs sm:text-[13px]">
          {isXmas ? (
            <Gift className="w-4 h-4 text-brand-gold shrink-0" />
          ) : (
            <Sparkles className="w-4 h-4 text-brand-gold shrink-0" />
          )}
          <span className="text-[#f7f4ed] drop-shadow-sm">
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
          className={`relative z-10 px-3.5 py-1 rounded-full text-[11px] font-bold uppercase tracking-widest shadow-md ${
            isXmas
              ? "bg-gradient-to-br from-[#a11e2d] via-[#c12739] to-[#871724] text-[#f7f4ed] border border-brand-gold/75"
              : "bg-brand-gold text-bg-dark"
          }`}
        >
          {active.percent}% OFF APPLIED
        </span>
      </div>
    );
  }

  return (
    <div className="relative max-w-4xl mx-auto">
      {/* Subtle outer ambient shadow/glow */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute -inset-1.5 rounded-3xl blur-2xl opacity-40 ${
          isXmas
            ? "bg-gradient-to-r from-[#0e4028]/70 via-[#dfb76c]/20 to-[#0e4028]/70"
            : "bg-gradient-to-r from-[#1b2436]/70 via-[#dfb76c]/25 to-[#1b2436]/70"
        }`}
      />

      <div
        className={`relative overflow-hidden rounded-3xl border shadow-2xl px-6 py-10 sm:px-16 sm:py-12 text-center ${
          isXmas ? "border-brand-gold/50" : "border-brand-gold/45"
        }`}
      >
        {/* Full-bleed bespoke generated holiday artwork */}
        <img
          src={bgImg}
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 w-full h-full object-cover object-center"
        />

        {/* Soft radial scrim over the center so typography stays effortless to read */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background: isXmas
              ? "radial-gradient(ellipse 68% 78% at 50% 50%, rgba(6, 26, 18, 0.72) 0%, rgba(6, 26, 18, 0.35) 65%, rgba(6, 26, 18, 0.12) 100%)"
              : "radial-gradient(ellipse 68% 78% at 50% 50%, rgba(11, 14, 22, 0.72) 0%, rgba(11, 14, 22, 0.32) 65%, rgba(11, 14, 22, 0.12) 100%)",
          }}
        />

        {/* Crisp overlaid Scripting Destiny editorial content */}
        <div className="relative z-10 max-w-xl mx-auto flex flex-col items-center space-y-3.5">
          <div className="inline-flex items-center justify-center gap-2 text-[11px] font-bold uppercase tracking-[0.22em] text-brand-gold drop-shadow-sm">
            {isXmas ? (
              <Gift className="w-3.5 h-3.5 text-[#f3dfb0]" />
            ) : (
              <Sparkles className="w-3.5 h-3.5 text-brand-gold" />
            )}
            <span>
              {isXmas
                ? "Christmas Sale · Dec 20 – Dec 25"
                : "End-of-Year 2027 Clarity Sale · Dec 26 – Jan 1"}
            </span>
          </div>

          <h2 className="font-display text-3xl sm:text-[2.35rem] font-normal text-[#f7f4ed] leading-[1.15] drop-shadow-md">
            {isXmas
              ? "50% Off All Readings, 2027 Forecasts & Bundles"
              : "30% Off All Readings, 2027 Forecasts & Bundles"}
          </h2>

          {/* Prominent Christmas-red ribbon callout matching banner scale */}
          <div
            className={`inline-flex items-center gap-2.5 px-6 py-2 rounded-full border shadow-xl ${
              isXmas
                ? "bg-gradient-to-r from-[#8f1826] via-[#be2536] to-[#8f1826] text-[#f7f4ed] border-brand-gold/80"
                : "bg-brand-gold text-bg-dark border-[#f7f4ed]/40"
            }`}
          >
            <span className="font-display text-xl sm:text-2xl font-bold tracking-tight leading-none">
              {active.percent}% OFF
            </span>
            <span
              className={`h-4 w-px ${
                isXmas ? "bg-brand-gold/60" : "bg-bg-dark/30"
              }`}
              aria-hidden="true"
            />
            <span
              className={`text-[10.5px] sm:text-[11px] font-extrabold uppercase tracking-[0.2em] leading-none ${
                isXmas ? "text-[#f3dfb0]" : "text-bg-dark/85"
              }`}
            >
              {isXmas ? "Christmas Sale" : "EOY Sale"}
            </span>
          </div>

          <p className="text-xs sm:text-[13.5px] text-[#e7e2d7] leading-relaxed max-w-lg drop-shadow-sm">
            {isXmas
              ? "A meaningful gift with zero shipping deadlines. Order for yourself or schedule a Christmas morning 8:00 AM gift delivery. Offer ends Dec 25 at 11:59 PM PST."
              : "Step into 2027 with clarity — every Life Strategy Blueprint, 2027 Annual Forecast, and Bundle is automatically 30% off. Offer ends Jan 1 at 11:59 PM PST."}
          </p>
        </div>
      </div>
    </div>
  );
}
