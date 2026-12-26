import React, { useEffect, useMemo, useState } from 'react';
import { Link } from '@tanstack/react-router';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Check,
  Gift,
  Loader2,
  Lock,
  MapPin,
  Search,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { POPULAR_CITIES } from './onboarding';
import { getActiveSeasonalSale, HolidaySaleBanner } from './HolidaySaleChrome';
import {
  FALLBACK_CATALOG,
  formatMoney,
  getCatalog,
  getIntakeDetails,
  recallIntake,
  rememberIntake,
  startCheckout,
  startDirectCheckout,
  validatePromoCode,
  type GiftCheckoutPayload,
  type IntakeDetails,
  type PaidTier,
  type ProductCatalog,
  type PromoValidationSuccess,
} from './orders';
import { SavedChartSignIn } from './SavedChartSignIn';
import { PromoCodeBox } from './PromoCodeBox';
import { trackInitiateCheckout } from '../lib/analytics';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const GIFT_PRESETS = [
  {
    id: 'christmas',
    label: 'Christmas / 2027',
    text: 'Merry Christmas! I wanted to share something unique and personal with you as we head into 2027. Wishing you clarity, good health, and a truly wonderful year ahead — hope you enjoy exploring what the year holds for you!',
  },
  {
    id: 'curious',
    label: 'Warm & Curious',
    text: 'Thought of you and wanted to send something a little different and deeply personal. Hope you have fun exploring your chart and that it brings a few helpful sparks of clarity for the chapter ahead!',
  },
  {
    id: 'short',
    label: 'Short & Sweet',
    text: 'Wishing you a joyful season and an inspiring 2027 ahead. Enjoy this personal blueprint — I hope it brings you perspective, encouragement, and good fortune!',
  },
];

const COMMON_TIMEZONES = [
  { value: 'Asia/Singapore', label: 'Singapore / KL / HK (GMT+8)', offsetMin: 480 },
  { value: 'Australia/Melbourne', label: 'Melbourne / Sydney (AEDT GMT+11)', offsetMin: 660 },
  { value: 'Asia/Tokyo', label: 'Tokyo / Seoul (GMT+9)', offsetMin: 540 },
  { value: 'Europe/London', label: 'London (GMT)', offsetMin: 0 },
  { value: 'Europe/Paris', label: 'Paris / Berlin (CET GMT+1)', offsetMin: 60 },
  { value: 'America/New_York', label: 'New York / Toronto (EST GMT-5)', offsetMin: -300 },
  { value: 'America/Chicago', label: 'Chicago (CST GMT-6)', offsetMin: -360 },
  { value: 'America/Los_Angeles', label: 'Los Angeles / Vancouver (PST GMT-8)', offsetMin: -480 },
];

function detectDefaultTimezone(): string {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (COMMON_TIMEZONES.some((t) => t.value === tz)) return tz;
  } catch {
    /* ignore */
  }
  return 'Asia/Singapore';
}

function buildDeliverAtIso(dateStr: string, tzValue: string): { iso: string; display: string } | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return null;
  const tzObj = COMMON_TIMEZONES.find((t) => t.value === tzValue) || COMMON_TIMEZONES[0];
  const [y, m, d] = dateStr.split('-').map(Number);
  // 08:00 local time -> UTC = 08:00 - offsetMin
  const utcMs = Date.UTC(y, m - 1, d, 8, 0, 0) - tzObj.offsetMin * 60_000;
  const niceDate = new Date(Date.UTC(y, m - 1, d, 12, 0, 0)).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
  return {
    iso: new Date(utcMs).toISOString(),
    display: `${niceDate} at 8:00 AM (${tzObj.value})`,
  };
}

export interface AnnualProductPageProps {
  mode: 'annual' | 'bundle';
  initialIntakeId?: string | null;
}

export function AnnualProductPage({ mode, initialIntakeId }: AnnualProductPageProps) {
  const tier: PaidTier = mode === 'bundle' ? 'bundle_2027' : 'annual';
  const [catalog, setCatalog] = useState<ProductCatalog>(FALLBACK_CATALOG);
  const [savedIntake, setSavedIntake] = useState<IntakeDetails | null>(null);

  // Chart & buyer form state
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [gender, setGender] = useState<'M' | 'F'>('F');
  const [birthDate, setBirthDate] = useState('');
  const [birthTime, setBirthTime] = useState('12:00');
  const [unknownBirthTime, setUnknownBirthTime] = useState(false);
  const [cityQuery, setCityQuery] = useState('');
  const [city, setCity] = useState('');
  const [longitude, setLongitude] = useState<number>(103.8198);
  const [timezone, setTimezone] = useState<string>('Asia/Singapore');
  const [cityResults, setCityResults] = useState<Array<{ name: string; country?: string; longitude: number; timezone: string }>>([]);
  const [lifeContext, setLifeContext] = useState('');
  const [marketingConsent, setMarketingConsent] = useState(false);

  // Gifting state
  const [isGift, setIsGift] = useState(false);
  const [giftKnowsDetails, setGiftKnowsDetails] = useState(false);
  const [senderName, setSenderName] = useState('');
  const [senderEmail, setSenderEmail] = useState('');
  const [recipientEmail, setRecipientEmail] = useState('');
  const [giftTheme, setGiftTheme] = useState<'christmas' | 'classic'>('christmas');
  const [giftMessage, setGiftMessage] = useState(GIFT_PRESETS[0].text);
  const [scheduleGift, setScheduleGift] = useState(false);
  const [deliverDate, setDeliverDate] = useState('2026-12-25');
  const [deliverTimezone, setDeliverTimezone] = useState<string>(() => detectDefaultTimezone());

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Discount / Promo code state
  const [promoInput, setPromoInput] = useState('');
  const [intakeLocked, setIntakeLocked] = useState(false);
  const [appliedPromo, setAppliedPromo] = useState<PromoValidationSuccess | null>(null);
  const [promoError, setPromoError] = useState<string | null>(null);
  const [promoLoading, setPromoLoading] = useState(false);

  const effectiveIntakeId = useMemo(() => {
    if (initialIntakeId && /^[0-9a-f]{32}$/i.test(initialIntakeId)) return initialIntakeId;
    if (typeof window !== 'undefined') return recallIntake();
    return null;
  }, [initialIntakeId]);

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
          if (!d) return;
          setSavedIntake(d);
          if (!isGift) {
            setName(d.input.name || '');
            setEmail(d.email || '');
            setGender(d.input.gender || 'F');
            setBirthDate(d.input.birthDate || '');
            setBirthTime(d.input.birthTime || '12:00');
            setUnknownBirthTime(Boolean(d.input.unknownBirthTime));
            setCity(d.input.city || '');
            setCityQuery(d.input.city || '');
            setLongitude(d.input.longitude || 103.8198);
            setTimezone(d.input.timezone || 'Asia/Singapore');
            setLifeContext(d.input.lifeContext || '');
          }
        })
        .catch(() => {});
    }
    return () => { alive = false; };
  }, [effectiveIntakeId]);

  // City autocomplete (instant POPULAR_CITIES match + debounced Open-Meteo lookup)
  useEffect(() => {
    const q = cityQuery.trim();
    if (q.length < 2 || q === city) {
      setCityResults([]);
      return;
    }
    const lower = q.toLowerCase();
    const localMatches = POPULAR_CITIES
      .filter((c) => c.name.toLowerCase().includes(lower) || c.label.toLowerCase().includes(lower))
      .slice(0, 5)
      .map((c) => ({ name: c.label, longitude: c.longitude, timezone: c.timezone }));
    setCityResults(localMatches);

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch(
          `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=5&format=json`,
          { signal: controller.signal }
        );
        if (!res.ok) return;
        const data = await res.json();
        if (controller.signal.aborted || !Array.isArray(data?.results)) return;
        const remoteMatches = data.results
          .filter(
            (r: { name?: string; longitude?: number; timezone?: string }) =>
              typeof r?.name === 'string' && typeof r?.longitude === 'number' && typeof r?.timezone === 'string'
          )
          .map((r: { name: string; admin1?: string; country?: string; longitude: number; timezone: string }) => ({
            name: `${r.name}${r.admin1 ? `, ${r.admin1}` : ''}${r.country ? `, ${r.country}` : ''}`,
            country: r.country,
            longitude: r.longitude,
            timezone: r.timezone,
          }));
        if (remoteMatches.length > 0) {
          setCityResults(remoteMatches);
        }
      } catch {
        // Keep localMatches on abort or network failure
      }
    }, 300);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [cityQuery, city]);

  const product = catalog.byTier[tier] ?? null;
  const fallbackProduct = FALLBACK_CATALOG.byTier[tier]!;
  const displayProduct = product ?? fallbackProduct;
  const isProductAvailable = Boolean(product);

  const listCents = displayProduct.priceCents;
  const compareAtCents =
    displayProduct.compareAtCents !== null && displayProduct.compareAtCents > listCents
      ? displayProduct.compareAtCents
      : null;
  const loyaltyCents = !isGift && savedIntake?.customer?.isReturning ? (savedIntake.customer.loyaltyDiscountCents || 0) : 0;
  const currency = appliedPromo?.currency || catalog.currency || 'usd';
  const finalCents = appliedPromo
    ? appliedPromo.finalCents
    : Math.max(50, listCents - loyaltyCents);

  const handleApplyPromo = async (codeOverride?: string) => {
    const code = (codeOverride ?? promoInput).trim();
    if (!code) {
      setPromoError('Please enter a discount code.');
      return;
    }
    setPromoLoading(true);
    setPromoError(null);
    const result = await validatePromoCode({
      code,
      tier,
      intakeId: !isGift ? savedIntake?.intakeId : undefined,
    });
    setPromoLoading(false);
    if (result.valid) {
      setAppliedPromo(result);
      setPromoInput(result.code);
      setPromoError(null);
    } else {
      setAppliedPromo(null);
      setPromoError(result.error);
    }
  };

  const handleRemovePromo = () => {
    setAppliedPromo(null);
    setPromoInput('');
    setPromoError(null);
  };

  // Re-validate applied promo when tier or gift/returning context changes
  const appliedPromoCode = appliedPromo?.code ?? null;
  useEffect(() => {
    if (!appliedPromoCode) return;
    let alive = true;
    setPromoLoading(true);
    validatePromoCode({
      code: appliedPromoCode,
      tier,
      intakeId: !isGift ? savedIntake?.intakeId : undefined,
    }).then((result) => {
      if (!alive) return;
      setPromoLoading(false);
      if (result.valid) {
        setAppliedPromo(result);
        setPromoError(null);
      } else {
        setAppliedPromo(null);
        setPromoError(result.error);
      }
    });
    return () => {
      alive = false;
    };
  }, [appliedPromoCode, tier, isGift, savedIntake?.intakeId]);

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!isProductAvailable) {
      return setError('This product is currently unavailable for purchase.');
    }

    const needsBirthDetails = !isGift || giftKnowsDetails;
    if (!name.trim()) return setError(isGift ? "Please enter the recipient's name." : 'Please enter your name.');
    if (needsBirthDetails) {
      const m = birthDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
      const yr = m ? Number(m[1]) : 0;
      if (!m || yr < 1900 || yr > 2100) {
        return setError('Please enter a valid birth date (year between 1900 and 2100).');
      }
    }

    if (isGift) {
      if (!EMAIL_RE.test(recipientEmail.trim())) return setError("Please enter a valid recipient email address.");
      if (!senderName.trim()) return setError('Please enter your name (so they know who the gift is from).');
      if (!EMAIL_RE.test(senderEmail.trim())) return setError('Please enter your email address for the Stripe receipt & delivery confirmation.');
    } else {
      if (!EMAIL_RE.test(email.trim())) return setError('Please enter a valid email address.');
    }

    setBusy(true);
    try {
      const effectiveDiscountCode = appliedPromo?.code || undefined;
      const metaEventId = trackInitiateCheckout({
        tier,
        tierName: displayProduct.name,
        value: Number((finalCents / 100).toFixed(2)),
        currency,
        source: mode === 'bundle' ? 'shop_bundle_page' : 'shop_annual_page',
        hasDiscount: Boolean(effectiveDiscountCode || loyaltyCents > 0 || compareAtCents),
      });

      // Fast-path: returning self-buyer using their saved intake without changing chart details
      const canReuseSaved =
        !isGift &&
        savedIntake &&
        savedIntake.input.birthDate === birthDate &&
        savedIntake.input.name === name.trim() &&
        (savedIntake.input.lifeContext || '') === lifeContext.trim();

      if (canReuseSaved) {
        const url = await startCheckout(savedIntake.intakeId, tier, effectiveDiscountCode, {
          returnTo: 'shop',
          metaEventId,
        });
        window.location.href = url;
        return;
      }

      let giftPayload: GiftCheckoutPayload | undefined;
      if (isGift) {
        const sched = scheduleGift ? buildDeliverAtIso(deliverDate, deliverTimezone) : null;
        giftPayload = {
          isGift: true,
          mode: giftKnowsDetails ? 'direct' : 'voucher',
          senderName: senderName.trim(),
          senderEmail: senderEmail.trim().toLowerCase(),
          recipientName: name.trim(),
          recipientEmail: recipientEmail.trim().toLowerCase(),
          message: giftMessage.trim() || undefined,
          theme: giftTheme,
          ...(sched ? { deliverAt: sched.iso, deliverTimezone, deliverDisplay: sched.display } : {}),
        };
      }

      const { url } = await startDirectCheckout(
        needsBirthDetails
          ? {
              name: name.trim(),
              gender,
              birthDate,
              birthTime: unknownBirthTime ? undefined : birthTime,
              unknownBirthTime,
              city: city || cityQuery.trim() || 'Singapore',
              longitude,
              timezone,
              lifeContext: lifeContext.trim() || undefined,
              language: 'en',
            }
          : {
              name: name.trim(),
              gender: 'M',
              birthDate: '',
              unknownBirthTime: true,
              city: '',
              longitude: 0,
              timezone: 'UTC',
              language: 'en',
            },
        isGift ? recipientEmail.trim() : email.trim(),
        isGift ? false : marketingConsent,
        tier,
        {
          returnTo: 'shop',
          gift: giftPayload,
          metaEventId,
          ...(effectiveDiscountCode ? { discountCode: effectiveDiscountCode } : {}),
        },
      );
      window.location.href = url;
    } catch (err: any) {
      setError(err?.message || 'Could not start checkout. Please try again.');
      setBusy(false);
    }
  };

  const activeSale = getActiveSeasonalSale();
  const saleSavingsCents =
    activeSale && compareAtCents !== null && compareAtCents > finalCents
      ? compareAtCents - finalCents
      : 0;
  const features = displayProduct.sections;

  return (
    <main className="relative z-20 max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-8">
      <HolidaySaleBanner compact />

      {/* Breadcrumb */}
      <Link
        to="/shop"
        search={effectiveIntakeId ? { intake: effectiveIntakeId } : {}}
        className="inline-flex items-center gap-1.5 text-xs font-medium text-text-dim hover:text-brand-gold transition-colors"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        <span>Back to All Products</span>
      </Link>

      {intakeLocked && effectiveIntakeId && <SavedChartSignIn intakeId={effectiveIntakeId} />}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Product Overview */}
        <div className="lg:col-span-5 space-y-5">
          {displayProduct.badge && (
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-brand-gold/40 bg-brand-gold/10 text-[11px] font-semibold uppercase tracking-widest text-brand-gold">
              <Sparkles className="w-3 h-3" />
              <span>{displayProduct.badge}</span>
            </div>
          )}

          <h1 className="font-display text-3xl sm:text-4xl font-normal text-text-main leading-tight">
            {displayProduct.name}
          </h1>

          <div className="space-y-1.5">
            <div className="flex flex-wrap items-baseline gap-3">
              <span className="font-display text-3xl text-brand-gold">{formatMoney(finalCents, currency)}</span>
              {appliedPromo && appliedPromo.discountCents > 0 ? (
                <>
                  <span className="text-sm text-text-dim line-through">
                    {formatMoney(appliedPromo.listCents, currency)}
                  </span>
                  <span className="text-xs px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                    {appliedPromo.code} · {appliedPromo.label || `Save ${formatMoney(appliedPromo.discountCents, currency)}`}
                  </span>
                </>
              ) : (
                <>
                  {compareAtCents !== null && (
                    <span className="text-sm text-text-dim line-through">
                      {formatMoney(compareAtCents, currency)}
                    </span>
                  )}
                  {loyaltyCents > 0 && (
                    <span className="text-xs px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                      Includes {formatMoney(loyaltyCents, currency)} loyalty credit
                    </span>
                  )}
                </>
              )}
            </div>
            {!appliedPromo && activeSale && saleSavingsCents > 0 && (
              <div className="text-xs font-medium text-emerald-400">
                Save {formatMoney(saleSavingsCents, currency)} with {activeSale.label}
              </div>
            )}
          </div>

          <p className="text-sm text-text-dim leading-relaxed">
            {displayProduct.description || displayProduct.summary}
          </p>

          {features.length > 0 && (
            <div className="rounded-sm border border-border-main bg-bg-panel p-5 space-y-3">
              <div className="text-xs font-semibold uppercase tracking-widest text-brand-gold">What You Receive</div>
              <ul className="space-y-2.5">
                {features.map((f, i) => (
                  <li key={i} className="flex items-start gap-2.5 text-xs text-text-main leading-relaxed">
                    <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="flex items-center gap-4 text-[11px] text-text-dim pt-1">
            <span className="inline-flex items-center gap-1.5"><Lock className="w-3.5 h-3.5 text-brand-gold" /> Powered by Stripe</span>
            <span className="inline-flex items-center gap-1.5"><ShieldCheck className="w-3.5 h-3.5 text-brand-gold" /> Instant PDF Delivery</span>
          </div>
        </div>

        {/* Right: Checkout & Gifting Form */}
        <form
          onSubmit={handleCheckout}
          className="lg:col-span-7 rounded-sm border border-border-main bg-bg-panel p-6 sm:p-7 space-y-5 shadow-xl"
        >
          {/* Gift Mode Toggle */}
          <div className="rounded-sm border border-brand-gold/35 bg-brand-gold/5 p-4 flex items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <Gift className="w-5 h-5 text-brand-gold shrink-0 mt-0.5" />
              <div>
                <div className="text-sm font-semibold text-text-main">Send as a Gift?</div>
                <p className="text-xs text-text-dim mt-0.5">
                  Sends a private gift voucher link — <span className="text-emerald-300 font-medium">no birth details needed</span>. Add a personal note, choose Christmas or Classic styling, and optionally schedule delivery for 8:00 AM on Christmas Day.
                </p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={isGift}
              onClick={() => {
                setIsGift((prev) => {
                  const next = !prev;
                  if (next) {
                    setName('');
                    setBirthDate('');
                    setLifeContext('');
                  }
                  return next;
                });
              }}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                isGift ? 'bg-brand-gold' : 'bg-border-main'
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-bg-dark shadow transition ${
                  isGift ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {/* Gift Details Section */}
          {isGift && (
            <div className="space-y-4 rounded-sm border border-border-main bg-bg-dark/60 p-4">
              <div className="text-xs font-semibold uppercase tracking-widest text-brand-gold">Gift &amp; Delivery Details</div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-text-dim mb-1">Your Name (Sender)</label>
                  <input
                    type="text"
                    required
                    value={senderName}
                    onChange={(e) => setSenderName(e.target.value)}
                    placeholder="e.g. Elena"
                    className="w-full rounded-sm border border-border-main bg-bg-panel px-3 py-2 text-sm text-text-main focus:outline-none focus:border-brand-gold"
                  />
                </div>
                <div>
                  <label className="block text-xs text-text-dim mb-1">Your Email (Receipt &amp; Confirmation)</label>
                  <input
                    type="email"
                    required
                    value={senderEmail}
                    onChange={(e) => setSenderEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full rounded-sm border border-border-main bg-bg-panel px-3 py-2 text-sm text-text-main focus:outline-none focus:border-brand-gold"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-text-dim mb-1">Recipient&apos;s Email (Where the Gift Is Sent)</label>
                <input
                  type="email"
                  required
                  value={recipientEmail}
                  onChange={(e) => setRecipientEmail(e.target.value)}
                  placeholder="recipient@example.com"
                  className="w-full rounded-sm border border-border-main bg-bg-panel px-3 py-2 text-sm text-text-main focus:outline-none focus:border-brand-gold"
                />
                <p className="text-[11px] text-text-dim mt-1">
                  Gift recipients are never added to marketing lists. Zero prices are shown on their email.
                </p>
              </div>

              {/* Theme Picker */}
              <div className="space-y-1.5">
                <label className="block text-xs text-text-dim">Email Card Theme</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setGiftTheme('christmas')}
                    className={`px-3 py-2 rounded-sm border text-xs font-medium transition ${
                      giftTheme === 'christmas'
                        ? 'border-brand-gold bg-brand-gold/15 text-brand-gold'
                        : 'border-border-main bg-bg-panel text-text-dim hover:text-text-main'
                    }`}
                  >
                    Christmas Holiday Edition
                  </button>
                  <button
                    type="button"
                    onClick={() => setGiftTheme('classic')}
                    className={`px-3 py-2 rounded-sm border text-xs font-medium transition ${
                      giftTheme === 'classic'
                        ? 'border-brand-gold bg-brand-gold/15 text-brand-gold'
                        : 'border-border-main bg-bg-panel text-text-dim hover:text-text-main'
                    }`}
                  >
                    Classic Gift Edition
                  </button>
                </div>
              </div>

              {/* Personal Message + 1-Tap Presets */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs text-text-dim">Personal Gift Message (Editable)</label>
                  <div className="flex flex-wrap gap-1.5">
                    {GIFT_PRESETS.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setGiftMessage(p.text)}
                        className="px-2 py-0.5 rounded text-[11px] border border-border-main bg-bg-panel text-text-dim hover:border-brand-gold hover:text-brand-gold transition"
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                </div>
                <textarea
                  rows={3}
                  maxLength={500}
                  value={giftMessage}
                  onChange={(e) => setGiftMessage(e.target.value)}
                  placeholder="Write a warm personal note..."
                  className="w-full rounded-sm border border-border-main bg-bg-panel px-3 py-2 text-xs text-text-main leading-relaxed focus:outline-none focus:border-brand-gold"
                />
              </div>

              {/* Delivery Timing */}
              <div className="space-y-2.5 pt-1 border-t border-border-main">
                <div className="flex items-center gap-4 text-xs">
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input type="radio" checked={!scheduleGift} onChange={() => setScheduleGift(false)} className="accent-brand-gold" />
                    <span>Send Immediately (within minutes)</span>
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input type="radio" checked={scheduleGift} onChange={() => setScheduleGift(true)} className="accent-brand-gold" />
                    <span className="inline-flex items-center gap-1"><Calendar className="w-3.5 h-3.5 text-brand-gold" /> Schedule a Date</span>
                  </label>
                </div>

                {scheduleGift && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <div>
                      <label className="block text-[11px] text-text-dim mb-1">Delivery Date</label>
                      <input
                        type="date"
                        value={deliverDate}
                        onChange={(e) => setDeliverDate(e.target.value)}
                        className="w-full rounded-sm border border-border-main bg-bg-panel px-3 py-2 text-xs text-text-main focus:outline-none focus:border-brand-gold"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-text-dim mb-1">Recipient Timezone (Delivers at 8:00 AM)</label>
                      <select
                        value={deliverTimezone}
                        onChange={(e) => setDeliverTimezone(e.target.value)}
                        className="w-full rounded-sm border border-border-main bg-bg-panel px-3 py-2 text-xs text-text-main focus:outline-none focus:border-brand-gold"
                      >
                        {COMMON_TIMEZONES.map((tz) => (
                          <option key={tz.value} value={tz.value}>{tz.label}</option>
                        ))}
                      </select>
                    </div>
                    <p className="sm:col-span-2 text-[11px] text-brand-gold/90">
                      {giftKnowsDetails
                        ? <>The PDF is generated right after checkout and emailed at <strong>8:00 AM ({deliverTimezone})</strong> on <strong>{deliverDate}</strong>. Their 7-day download window begins on delivery day.</>
                        : <>Your recipient will receive their private <strong>$0 gift claim link</strong> at <strong>8:00 AM ({deliverTimezone})</strong> on <strong>{deliverDate}</strong> so they can enter their own birth details.</>}
                    </p>
                  </div>
                )}
              </div>

              {/* Gift Voucher Link Mode vs Direct Birth Entry */}
              <div className="rounded-sm border border-emerald-500/35 bg-emerald-950/25 p-3.5 space-y-2">
                <p className="text-xs text-[#d6e7dc] leading-relaxed">
                  <strong className="text-emerald-300">No birth time needed!</strong> We&apos;ll email <strong>{name.trim() || 'your recipient'}</strong> a private single-use gift link so they can enter their own birth date, time &amp; city and claim their report for <strong>$0.00</strong> — keeping the surprise intact.
                </p>
                <label className="flex items-center gap-2 cursor-pointer text-[11.5px] text-text-dim hover:text-text-main">
                  <input
                    type="checkbox"
                    checked={giftKnowsDetails}
                    onChange={(e) => setGiftKnowsDetails(e.target.checked)}
                    className="rounded border-border-main bg-bg-dark accent-brand-gold"
                  />
                  <span>I already know their birth details — generate it for them now</span>
                </label>
              </div>
            </div>
          )}

          {/* Birth Chart Details (hidden in Gift Voucher mode!) */}
          <div className="space-y-4">
            <div className="text-xs font-semibold uppercase tracking-widest text-brand-gold">
              {isGift
                ? giftKnowsDetails
                  ? "Recipient's Birth Details"
                  : 'Recipient Name'
                : 'Your Birth Details'}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className={isGift && !giftKnowsDetails ? 'sm:col-span-2' : ''}>
                <label className="block text-xs text-text-dim mb-1">{isGift ? "Recipient's Name" : 'Your Name'}</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={isGift ? 'e.g. Sarah' : 'e.g. Alex'}
                  className="w-full rounded-sm border border-border-main bg-bg-dark px-3 py-2 text-sm text-text-main focus:outline-none focus:border-brand-gold"
                />
              </div>
              {!isGift && (
                <div>
                  <label className="block text-xs text-text-dim mb-1">Your Email (PDF Delivery)</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full rounded-sm border border-border-main bg-bg-dark px-3 py-2 text-sm text-text-main focus:outline-none focus:border-brand-gold"
                  />
                </div>
              )}
              {(!isGift || giftKnowsDetails) && (
                <>
              <div>
                <label className="block text-xs text-text-dim mb-1">Birth Date</label>
                <input
                  type="date"
                  required
                  min="1900-01-01"
                  max="2100-12-31"
                  value={birthDate}
                  onChange={(e) => setBirthDate(e.target.value)}
                  className="w-full rounded-sm border border-border-main bg-bg-dark px-3 py-2 text-sm text-text-main focus:outline-none focus:border-brand-gold"
                />
              </div>
              <div>
                <label className="block text-xs text-text-dim mb-1">Gender at Birth</label>
                <div className="grid grid-cols-2 gap-2">
                  {(['F', 'M'] as const).map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => setGender(g)}
                      className={`py-2 rounded-sm border text-xs font-medium transition ${
                        gender === g
                          ? 'border-brand-gold bg-brand-gold/15 text-brand-gold'
                          : 'border-border-main bg-bg-dark text-text-dim hover:text-text-main'
                      }`}
                    >
                      {g === 'F' ? 'Female' : 'Male'}
                    </button>
                  ))}
                </div>
              </div>
                </>
              )}
            </div>

            {(!isGift || giftKnowsDetails) && (
              <>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs text-text-dim">Birth Time</label>
                  <label className="inline-flex items-center gap-1.5 text-[11px] text-text-dim cursor-pointer">
                    <input
                      type="checkbox"
                      checked={unknownBirthTime}
                      onChange={(e) => setUnknownBirthTime(e.target.checked)}
                      className="accent-brand-gold"
                    />
                    <span>Unknown</span>
                  </label>
                </div>
                <input
                  type="time"
                  disabled={unknownBirthTime}
                  value={birthTime}
                  onChange={(e) => setBirthTime(e.target.value)}
                  className="w-full rounded-sm border border-border-main bg-bg-dark px-3 py-2 text-sm text-text-main disabled:opacity-40 focus:outline-none focus:border-brand-gold"
                />
              </div>
              <div className="relative">
                <label className="block text-xs text-text-dim mb-1">Birth City (for True Solar Time)</label>
                <div className="relative">
                  <MapPin className="w-3.5 h-3.5 text-text-dim absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={cityQuery}
                    onChange={(e) => { setCityQuery(e.target.value); setCity(''); }}
                    placeholder="e.g. Singapore, Melbourne, London"
                    className="w-full rounded-sm border border-border-main bg-bg-dark pl-8 pr-3 py-2 text-sm text-text-main focus:outline-none focus:border-brand-gold"
                  />
                </div>
                {cityResults.length > 0 && (
                  <div className="absolute z-20 mt-1 w-full rounded-sm border border-border-main bg-bg-panel shadow-lg overflow-hidden">
                    {cityResults.map((c, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => {
                          setCity(c.name);
                          setCityQuery(c.name);
                          setLongitude(c.longitude);
                          setTimezone(c.timezone);
                          setCityResults([]);
                        }}
                        className="w-full text-left px-3 py-2 text-xs text-text-main hover:bg-brand-gold/10 flex items-center justify-between"
                      >
                        <span>{c.name}</span>
                        <Search className="w-3 h-3 text-text-dim" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
              </>
            )}

            {/* Open-Ended Focus Field (Single lifeContext shared across reports for bundle_2027) */}
            {(!isGift || giftKnowsDetails) && (
            <div>
              <label className="block text-xs font-medium text-text-main mb-1">
                {tier === 'bundle_2027' ? (
                  <>
                    What would you like both your Natal Blueprint &amp; 2027 Forecast to address?{' '}
                    <span className="text-text-dim font-normal">(Optional)</span>
                  </>
                ) : (
                  <>
                    What would you like this 2027 forecast to focus on?{' '}
                    <span className="text-text-dim font-normal">(Optional)</span>
                  </>
                )}
              </label>
              <textarea
                rows={3}
                maxLength={800}
                value={lifeContext}
                onChange={(e) => setLifeContext(e.target.value)}
                placeholder={
                  tier === 'bundle_2027'
                    ? 'e.g. Weighing a career transition or business launch in 2027, navigating a relationship crossroads, or wanting clarity on wealth and timing over the coming years…'
                    : 'Share any key decisions or goals for 2027 — e.g., timing a career pivot or business launch, relocating abroad, navigating a relationship milestone, or pacing major financial commitments.'
                }
                className="w-full rounded-sm border border-border-main bg-bg-dark px-3 py-2 text-xs text-text-main leading-relaxed placeholder:text-text-dim/70 focus:outline-none focus:border-brand-gold"
              />
              <p className="text-[11px] text-text-dim mt-1">
                {tier === 'bundle_2027'
                  ? 'Shared across both reports—your Natal Blueprint examines the long-term pattern while your 2027 Forecast maps month-by-month timing.'
                  : 'Your 2027 analysis will factor this in and highlight the exact months to push, pivot, consolidate, or defend.'}
              </p>
            </div>
            )}

            {/* Value-framed Marketing Opt-in (Self-Buyers Only) */}
            {!isGift && (
              <label className="flex items-start gap-2.5 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={marketingConsent}
                  onChange={(e) => setMarketingConsent(e.target.checked)}
                  className="mt-0.5 rounded border-border-main bg-bg-dark accent-brand-gold"
                />
                <span className="text-[11.5px] text-text-dim leading-relaxed">
                  Yes, send me my returning-customer loyalty credits, seasonal BaZi timing notes, and early access to the 2028 Annual Forecast (unsubscribe anytime).
                </span>
              </label>
            )}
          </div>

          {/* Optional Discount Code Box */}
          {isProductAvailable && (
            <PromoCodeBox
              inputId={`promo-${tier}`}
              codeInput={promoInput}
              onCodeInputChange={(val) => {
                setPromoInput(val);
                if (promoError) setPromoError(null);
              }}
              appliedPromo={appliedPromo}
              promoError={promoError}
              validating={promoLoading}
              onApply={() => void handleApplyPromo()}
              onRemove={handleRemovePromo}
              disabled={busy}
            />
          )}

          {!isProductAvailable && (
            <div className="rounded-sm border border-amber-500/40 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-200">
              This reading is currently unavailable. Please return to the shop to view active products.
            </div>
          )}

          {error && (
            <div className="rounded-sm border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-300">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={busy || !isProductAvailable}
            className="w-full min-h-[50px] px-6 rounded-sm bg-brand-gold text-bg-dark font-semibold text-sm inline-flex items-center justify-center gap-2 hover:brightness-105 transition-all disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            {!isProductAvailable ? (
              <span>Currently Unavailable</span>
            ) : busy ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Opening Secure Stripe Checkout...</span>
              </>
            ) : (
              <>
                <span>
                  {isGift
                    ? `Gift Now · ${formatMoney(finalCents, currency)}`
                    : `Continue to Checkout · ${formatMoney(finalCents, currency)}`}
                </span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>
      </div>
    </main>
  );
}
