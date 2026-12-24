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
  FALLBACK_CATALOG,
  formatMoney,
  getCatalog,
  getIntakeDetails,
  recallIntake,
  rememberIntake,
  type CatalogProduct,
  type IntakeDetails,
  type PaidTier,
  type ProductCatalog,
} from "@/shop/orders";
import { SavedChartSignIn } from "@/shop/SavedChartSignIn";
import { getActiveSeasonalSale, HolidaySaleBanner } from "@/shop/HolidaySaleChrome";
import { trackAddToCart } from "@/lib/analytics";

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
  const [catalog, setCatalog] = useState<ProductCatalog>(FALLBACK_CATALOG);
  const [savedIntake, setSavedIntake] = useState<IntakeDetails | null>(null);
  const [intakeLocked, setIntakeLocked] = useState(false);

  const effectiveIntakeId = useMemo(() => {
    if (intake && /^[0-9a-f]{32}$/i.test(intake)) return intake;
    if (typeof window !== "undefined") return recallIntake();
    return null;
  }, [intake]);

  useEffect(() => {
    let alive = true;
    getCatalog()
      .then((c) => {
        if (alive) setCatalog(c);
      })
      .catch(() => {});
    if (effectiveIntakeId) {
      rememberIntake(effectiveIntakeId);
      getIntakeDetails(effectiveIntakeId)
        .then((d) => {
          if (!alive) return;
          setIntakeLocked(!d);
          if (d) setSavedIntake(d);
        })
        .catch(() => {});
    }
    return () => {
      alive = false;
    };
  }, [effectiveIntakeId]);

  const currency = catalog.currency || "usd";
  const searchObj = effectiveIntakeId ? { intake: effectiveIntakeId } : {};
  const activeSale = getActiveSeasonalSale();
  const saleSavingsText = (priceCents: number, compareAtCents: number | null) => {
    if (!activeSale || compareAtCents === null || compareAtCents <= priceCents) return null;
    const saved = compareAtCents - priceCents;
    return `Save ${formatMoney(saved, currency)} with ${activeSale.label}`;
  };

  const bundleProduct = catalog.byTier.bundle_2027 ?? null;
  const annualProduct = catalog.byTier.annual ?? null;
  const blueprintProducts = useMemo(() => {
    const tiers: PaidTier[] = ["standard", "premium", "consult"];
    return tiers
      .map((t) => catalog.byTier[t])
      .filter((p): p is CatalogProduct => Boolean(p))
      .sort((a, b) => a.sortOrder - b.sortOrder);
  }, [catalog]);

  const lowestBlueprintCents = useMemo(() => {
    if (blueprintProducts.length === 0) return null;
    return Math.min(...blueprintProducts.map((p) => p.priceCents));
  }, [blueprintProducts]);

  const showTwoColumnGrid = blueprintProducts.length > 0 && Boolean(annualProduct);

  return (
    <main className="relative z-20 max-w-5xl mx-auto px-4 sm:px-6 py-10 sm:py-14 space-y-10">
      {/* Seasonal Christmas / End-of-Year Sale Banner */}
      <HolidaySaleBanner />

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
      {intakeLocked && effectiveIntakeId && <SavedChartSignIn intakeId={effectiveIntakeId} />}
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

      {/* Featured Holiday Bundle Banner (hidden if bundle_2027 is inactive in CMS) */}
      {bundleProduct && (
        <section className="rounded-sm border border-brand-gold/50 bg-gradient-to-br from-bg-panel via-bg-panel to-brand-gold/10 p-6 sm:p-8 shadow-xl">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-2.5 max-w-xl">
              {bundleProduct.badge && (
                <div className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-emerald-400">
                  <Gift className="w-3.5 h-3.5" />
                  <span>{bundleProduct.badge}</span>
                </div>
              )}
              <h2 className="font-display text-2xl sm:text-3xl font-normal text-text-main">
                {bundleProduct.name}
              </h2>
              <p className="text-sm text-text-dim leading-relaxed">
                {bundleProduct.description || bundleProduct.summary}
              </p>
            </div>
            <div className="flex flex-col items-start md:items-end gap-2 shrink-0">
              <div className="flex items-baseline gap-2.5">
                <span className="font-display text-3xl text-brand-gold">
                  {formatMoney(bundleProduct.priceCents, currency)}
                </span>
                {bundleProduct.compareAtCents !== null &&
                  bundleProduct.compareAtCents > bundleProduct.priceCents && (
                    <span className="text-sm text-text-dim line-through">
                      {formatMoney(bundleProduct.compareAtCents, currency)}
                    </span>
                  )}
              </div>
              {saleSavingsText(bundleProduct.priceCents, bundleProduct.compareAtCents) && (
                <div className="text-[11.5px] font-medium text-emerald-400">
                  {saleSavingsText(bundleProduct.priceCents, bundleProduct.compareAtCents)}
                </div>
              )}
              <Link
                to="/shop/$slug"
                params={{ slug: "holiday-bundle" }}
                search={searchObj}
                onClick={() =>
                  trackAddToCart({
                    tier: "bundle_2027",
                    tierName: bundleProduct.name,
                    value: Number((bundleProduct.priceCents / 100).toFixed(2)),
                    currency,
                    source: "shop_catalog_bundle",
                  })
                }
                className="inline-flex items-center justify-center gap-2 min-h-[46px] px-6 rounded-sm bg-brand-gold text-bg-dark font-semibold text-sm hover:brightness-105 transition-all"
              >
                <span>Order or Gift Bundle</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </section>
      )}

      {/* 2-Product Storefront Grid */}
      {(blueprintProducts.length > 0 || annualProduct) && (
        <section
          className={`grid grid-cols-1 gap-6 ${showTwoColumnGrid ? "md:grid-cols-2" : "max-w-xl mx-auto"}`}
        >
          {/* Product 1: Life Strategy Blueprint (hidden if all 3 blueprint tiers are inactive in CMS) */}
          {blueprintProducts.length > 0 && (
            <div className="rounded-sm border border-border-main bg-bg-panel p-6 sm:p-7 flex flex-col justify-between space-y-6 hover:border-brand-gold/50 transition-colors">
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-brand-gold">
                    <Compass className="w-3.5 h-3.5" />
                    <span>Natal Chart &amp; 10-Year Cycles</span>
                  </span>
                  {lowestBlueprintCents !== null && (
                    <span className="text-xs text-text-dim">
                      From {formatMoney(lowestBlueprintCents, currency)}
                    </span>
                  )}
                </div>
                <h2 className="font-display text-2xl font-normal text-text-main">
                  The Life Strategy Blueprint
                </h2>
                <p className="text-sm text-text-dim leading-relaxed">
                  Your complete natal wiring, elemental balance, career &amp; relationship playbooks, and 10-year Luck Cycle roadmap. Choose from:
                </p>
                <ul className="space-y-2 text-xs text-text-main">
                  {blueprintProducts.map((p, idx) => (
                    <li
                      key={p.tier}
                      className={`flex items-baseline justify-between gap-2 ${
                        idx < blueprintProducts.length - 1 ? "border-b border-border-main/60 pb-2" : ""
                      }`}
                    >
                      <span>
                        {p.name}
                        {p.tagline ? (
                          <span className="text-text-dim"> · {p.tagline}</span>
                        ) : null}
                      </span>
                      <span className="flex flex-col items-end shrink-0">
                        <span className="inline-flex items-baseline gap-1.5">
                          {p.compareAtCents !== null && p.compareAtCents > p.priceCents && (
                            <span className="text-text-dim line-through">
                              {formatMoney(p.compareAtCents, currency)}
                            </span>
                          )}
                          <strong className="text-brand-gold">{formatMoney(p.priceCents, currency)}</strong>
                        </span>
                        {saleSavingsText(p.priceCents, p.compareAtCents) && (
                          <span className="text-[10.5px] font-medium text-emerald-400 whitespace-nowrap mt-0.5">
                            {saleSavingsText(p.priceCents, p.compareAtCents)}
                          </span>
                        )}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              <Link
                to="/shop/$slug"
                params={{ slug: "life-blueprint" }}
                search={searchObj}
                onClick={() =>
                  trackAddToCart({
                    tier: "life_blueprint",
                    tierName: "The Life Strategy Blueprint",
                    ...(lowestBlueprintCents !== null
                      ? { value: Number((lowestBlueprintCents / 100).toFixed(2)), currency }
                      : {}),
                    source: "shop_catalog_blueprint",
                  })
                }
                className="w-full min-h-[46px] px-5 rounded-sm bg-brand-gold text-bg-dark font-semibold text-sm inline-flex items-center justify-center gap-2 hover:brightness-105 transition-all"
              >
                <span>Explore Life Blueprints</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          )}

          {/* Product 2: 2027 Annual BaZi Forecast (hidden if annual is inactive in CMS) */}
          {annualProduct && (
            <div className="rounded-sm border border-border-main bg-bg-panel p-6 sm:p-7 flex flex-col justify-between space-y-6 hover:border-brand-gold/50 transition-colors">
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  {annualProduct.badge ? (
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-emerald-400">
                      <Calendar className="w-3.5 h-3.5" />
                      <span>{annualProduct.badge}</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-brand-gold">
                      <Calendar className="w-3.5 h-3.5" />
                      <span>{annualProduct.tagline || "Year-Ahead Forecast"}</span>
                    </span>
                  )}
                  <span className="flex flex-col items-end shrink-0">
                    <span className="inline-flex items-baseline gap-1.5 text-xs">
                      {annualProduct.compareAtCents !== null &&
                        annualProduct.compareAtCents > annualProduct.priceCents && (
                          <span className="text-text-dim line-through">
                            {formatMoney(annualProduct.compareAtCents, currency)}
                          </span>
                        )}
                      <span className="font-semibold text-brand-gold">
                        {formatMoney(annualProduct.priceCents, currency)}
                      </span>
                    </span>
                    {saleSavingsText(annualProduct.priceCents, annualProduct.compareAtCents) && (
                      <span className="text-[10.5px] font-medium text-emerald-400 whitespace-nowrap mt-0.5">
                        {saleSavingsText(annualProduct.priceCents, annualProduct.compareAtCents)}
                      </span>
                    )}
                  </span>
                </div>
                <h2 className="font-display text-2xl font-normal text-text-main">
                  {annualProduct.name}
                </h2>
                <p className="text-sm text-text-dim leading-relaxed">
                  {annualProduct.summary || annualProduct.description}
                </p>
                {annualProduct.sections.length > 0 && (
                  <ul className="space-y-2 text-xs text-text-main">
                    {annualProduct.sections.map((section, idx) => (
                      <li
                        key={section}
                        className={
                          idx < annualProduct.sections.length - 1
                            ? "border-b border-border-main/60 pb-2"
                            : ""
                        }
                      >
                        • {section}
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <Link
                to="/shop/$slug"
                params={{ slug: "2027-annual-forecast" }}
                search={searchObj}
                onClick={() =>
                  trackAddToCart({
                    tier: "annual",
                    tierName: annualProduct.name,
                    value: Number((annualProduct.priceCents / 100).toFixed(2)),
                    currency,
                    source: "shop_catalog_annual",
                  })
                }
                className="w-full min-h-[46px] px-5 rounded-sm border border-brand-gold text-brand-gold font-semibold text-sm inline-flex items-center justify-center gap-2 hover:bg-brand-gold hover:text-bg-dark transition-all"
              >
                <span>Order or Gift 2027 Forecast</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          )}
        </section>
      )}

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
