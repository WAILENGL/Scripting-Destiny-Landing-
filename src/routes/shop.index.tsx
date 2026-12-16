import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  Calendar,
  Compass,
  Gift,
  Lock,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from "lucide-react";
import {
  formatMoney,
  getIntakeDetails,
  getPrices,
  recallIntake,
  rememberIntake,
  type IntakeDetails,
  type Prices,
} from "@/shop/orders";

export const Route = createFileRoute("/shop/")({
  validateSearch: (
    search: Record<string, unknown>,
  ): { intake?: string; checkout?: string; tier?: string } => ({
    intake: typeof search.intake === "string" ? search.intake : undefined,
    checkout: typeof search.checkout === "string" ? search.checkout : undefined,
    tier: typeof search.tier === "string" ? search.tier : undefined,
  }),
  component: ShopCatalogPage,
});

function ShopCatalogPage() {
  const { intake } = Route.useSearch();
  const [prices, setPrices] = useState<Prices | null>(null);
  const [savedIntake, setSavedIntake] = useState<IntakeDetails | null>(null);

  const effectiveIntakeId = useMemo(() => {
    if (intake && /^[0-9a-f]{32}$/i.test(intake)) return intake;
    if (typeof window !== "undefined") return recallIntake();
    return null;
  }, [intake]);

  useEffect(() => {
    let alive = true;
    getPrices().then((p) => alive && setPrices(p)).catch(() => {});
    if (effectiveIntakeId) {
      rememberIntake(effectiveIntakeId);
      getIntakeDetails(effectiveIntakeId)
        .then((d) => alive && d && setSavedIntake(d))
        .catch(() => {});
    }
    return () => { alive = false; };
  }, [effectiveIntakeId]);

  const currency = prices?.currency || "usd";
  const searchObj = effectiveIntakeId ? { intake: effectiveIntakeId } : {};

  return (
    <main className="max-w-5xl mx-auto px-4 sm:px-6 py-10 sm:py-14 space-y-10">
      {/* Hero + Payment Trust Strip */}
      <div className="text-center max-w-2xl mx-auto space-y-4">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-brand-gold/40 bg-brand-gold/10 text-[11px] font-semibold uppercase tracking-widest text-brand-gold">
          <Sparkles className="w-3 h-3" />
          <span>Classical BaZi · True Solar Time</span>
        </div>
        <h1 className="font-display text-3xl sm:text-5xl font-normal text-text-main leading-tight">
          Choose Your BaZi Reading
        </h1>
        <p className="text-sm sm:text-base text-text-dim leading-relaxed">
          Precision-calculated to your exact birth date, time, and city. Delivered as a luxury PDF straight to your inbox within minutes — or gifted with a personal note.
        </p>

        {/* Payment Trust Row */}
        <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 pt-2 text-[11.5px] text-text-dim">
          <span className="inline-flex items-center gap-1.5"><Lock className="w-3.5 h-3.5 text-brand-gold" /> Powered by Stripe</span>
          <span>Visa · Mastercard · Amex · Apple Pay · Google Pay</span>
          <span className="inline-flex items-center gap-1.5"><ShieldCheck className="w-3.5 h-3.5 text-brand-gold" /> Instant Delivery</span>
        </div>
      </div>

      {/* Returning Customer Banner (Preserves ?intake=... discounts & saved birth details) */}
      {savedIntake && (
        <div className="rounded-sm border border-brand-gold/40 bg-brand-gold/10 px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <UserCheck className="w-5 h-5 text-brand-gold shrink-0 mt-0.5" />
            <div>
              <div className="text-sm font-semibold text-text-main">
                Welcome back, {savedIntake.input.name} — your birth details are saved
              </div>
              <p className="text-xs text-text-dim mt-0.5">
                {savedIntake.upgradeCreditCents
                  ? `Your ${formatMoney(savedIntake.upgradeCreditCents, currency)} paid upgrade credit applies automatically on Life Blueprint upgrades.`
                  : savedIntake.customer?.isReturning && savedIntake.customer.loyaltyDiscountCents
                    ? `Your ${formatMoney(savedIntake.customer.loyaltyDiscountCents, currency)} returning-customer loyalty credit is ready at checkout.`
                    : "Choose any report below and your saved chart details will pre-fill automatically."}
              </p>
            </div>
          </div>
          <Link
            to="/account"
            search={searchObj}
            className="text-xs font-semibold text-brand-gold hover:underline shrink-0"
          >
            Open My Account →
          </Link>
        </div>
      )}

      {/* Featured Holiday Bundle Banner */}
      <section className="rounded-sm border border-brand-gold/50 bg-gradient-to-br from-bg-panel via-bg-panel to-brand-gold/10 p-6 sm:p-8 shadow-xl">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2.5 max-w-xl">
            <div className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-emerald-400">
              <Gift className="w-3.5 h-3.5" />
              <span>Christmas Holiday Bundle · Save 20%</span>
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-normal text-text-main">
              2027 Complete Clarity Bundle
            </h2>
            <p className="text-sm text-text-dim leading-relaxed">
              Get BOTH our <strong className="text-text-main">24-Page Full Life Strategy Dossier</strong> ($49.99 value) and your personalized{" "}
              <strong className="text-text-main">2027 Annual BaZi Forecast</strong> ($29.97 value) together — for yourself or scheduled as a Christmas morning gift.
            </p>
          </div>
          <div className="flex flex-col items-start md:items-end gap-2.5 shrink-0">
            <div className="flex items-baseline gap-2.5">
              <span className="font-display text-3xl text-brand-gold">
                {formatMoney(prices?.bundle_2027 ?? 6396, currency)}
              </span>
              <span className="text-sm text-text-dim line-through">{formatMoney(7996, currency)}</span>
            </div>
            <Link
              to="/shop/$slug"
              params={{ slug: "holiday-bundle" }}
              search={searchObj}
              className="inline-flex items-center justify-center gap-2 min-h-[46px] px-6 rounded-sm bg-brand-gold text-bg-dark font-semibold text-sm hover:brightness-105 transition-all"
            >
              <span>Order or Gift Bundle</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* 2-Product Storefront Grid */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Product 1: Life Strategy Blueprint */}
        <div className="rounded-sm border border-border-main bg-bg-panel p-6 sm:p-7 flex flex-col justify-between space-y-6 hover:border-brand-gold/50 transition-colors">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-brand-gold">
                <Compass className="w-3.5 h-3.5" />
                <span>Natal Chart &amp; 10-Year Cycles</span>
              </span>
              <span className="text-xs text-text-dim">From {formatMoney(prices?.standard ?? 1599, currency)}</span>
            </div>
            <h2 className="font-display text-2xl font-normal text-text-main">
              The Life Strategy Blueprint
            </h2>
            <p className="text-sm text-text-dim leading-relaxed">
              Your complete natal wiring, elemental balance, career &amp; relationship playbooks, and 10-year Luck Cycle roadmap. Choose from:
            </p>
            <ul className="space-y-2 text-xs text-text-main">
              <li className="flex justify-between border-b border-border-main/60 pb-2">
                <span>Standard Reading (12-page PDF)</span>
                <strong className="text-brand-gold">{formatMoney(prices?.standard ?? 1599, currency)}</strong>
              </li>
              <li className="flex justify-between border-b border-border-main/60 pb-2">
                <span>Full Strategy Dossier (24-page PDF)</span>
                <strong className="text-brand-gold">{formatMoney(prices?.premium ?? 3999, currency)}</strong>
              </li>
              <li className="flex justify-between">
                <span>7-Day Private Email Consultation + Full PDF</span>
                <strong className="text-brand-gold">{formatMoney(prices?.consult ?? 15900, currency)}</strong>
              </li>
            </ul>
          </div>

          <Link
            to="/shop/$slug"
            params={{ slug: "life-blueprint" }}
            search={searchObj}
            className="w-full min-h-[46px] px-5 rounded-sm bg-brand-gold text-bg-dark font-semibold text-sm inline-flex items-center justify-center gap-2 hover:brightness-105 transition-all"
          >
            <span>Explore Life Blueprints</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {/* Product 2: 2027 Annual BaZi Forecast */}
        <div className="rounded-sm border border-border-main bg-bg-panel p-6 sm:p-7 flex flex-col justify-between space-y-6 hover:border-brand-gold/50 transition-colors">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-emerald-400">
                <Calendar className="w-3.5 h-3.5" />
                <span>Year-Ahead · 20% Off</span>
              </span>
              <span className="inline-flex items-baseline gap-1.5 text-xs">
                <span className="text-text-dim line-through">{formatMoney(3746, currency)}</span>
                <span className="font-semibold text-brand-gold">{formatMoney(prices?.annual ?? 2997, currency)}</span>
              </span>
            </div>
            <h2 className="font-display text-2xl font-normal text-text-main">
              2027 Annual BaZi Forecast
            </h2>
            <p className="text-sm text-text-dim leading-relaxed">
              Your tactical, month-by-month 2027 timing forecast — tailored directly to your 2027 career, business, relocation, or relationship priorities.
            </p>
            <ul className="space-y-2 text-xs text-text-main">
              <li className="border-b border-border-main/60 pb-2">• Zero-Jargon 2027 Executive Scorecard (Page 2)</li>
              <li className="border-b border-border-main/60 pb-2">• One-Page 3×4 Monthly Action Grid with vertical element pillars</li>
              <li>• 12 full-page monthly deep dives (PUSH / PIVOT / CONSOLIDATE / DEFENSE)</li>
            </ul>
          </div>

          <Link
            to="/shop/$slug"
            params={{ slug: "2027-annual-forecast" }}
            search={searchObj}
            className="w-full min-h-[46px] px-5 rounded-sm border border-brand-gold text-brand-gold font-semibold text-sm inline-flex items-center justify-center gap-2 hover:bg-brand-gold hover:text-bg-dark transition-all"
          >
            <span>Order or Gift 2027 Forecast</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </section>

      {/* Free Blueprint Teaser */}
      <div className="text-center pt-2 text-xs text-text-dim">
        Want to test our accuracy first?{" "}
        <Link to="/survey" className="text-brand-gold hover:underline font-medium">
          Take the 60-second survey for a Free BaZi Blueprint PDF →
        </Link>
      </div>
    </main>
  );
}
