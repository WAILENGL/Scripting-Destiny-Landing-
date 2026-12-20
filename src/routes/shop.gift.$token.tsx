import { createFileRoute, Link } from "@tanstack/react-router";
import React, { useEffect, useState } from "react";
import {
  CheckCircle2,
  Gift,
  Loader2,
  MapPin,
  Search,
  Sparkles,
} from "lucide-react";
import { POPULAR_CITIES } from "@/shop/onboarding";
import {
  getGiftVoucher,
  redeemGiftVoucher,
  type GiftVoucherSummary,
} from "@/shop/orders";

export const Route = createFileRoute("/shop/gift/$token")({
  component: GiftClaimPage,
});

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface CityOption {
  name: string;
  longitude: number;
  timezone: string;
}

function GiftClaimPage() {
  const { token } = Route.useParams();
  const [loading, setLoading] = useState(true);
  const [voucher, setVoucher] = useState<GiftVoucherSummary | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [gender, setGender] = useState<"F" | "M">("F");
  const [birthDate, setBirthDate] = useState("");
  const [birthTime, setBirthTime] = useState("12:00");
  const [unknownBirthTime, setUnknownBirthTime] = useState(false);
  const [cityQuery, setCityQuery] = useState("");
  const [city, setCity] = useState("Singapore");
  const [longitude, setLongitude] = useState(103.8198);
  const [timezone, setTimezone] = useState("Asia/Singapore");
  const [cityResults, setCityResults] = useState<CityOption[]>([]);
  const [lifeContext, setLifeContext] = useState("");
  const [marketingConsent, setMarketingConsent] = useState(false);

  const [busy, setBusy] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [claimed, setClaimed] = useState<{
    productName: string;
    email: string;
  } | null>(null);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setLoadError(null);
    getGiftVoucher(token)
      .then((v) => {
        if (!alive) return;
        setVoucher(v);
        setName(v.recipientName || "");
        setEmail(v.recipientEmail || "");
      })
      .catch((err: any) => {
        if (!alive) return;
        setLoadError(err?.message || "This gift link could not be found.");
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [token]);

  useEffect(() => {
    const q = cityQuery.trim();
    if (q.length < 2) {
      setCityResults([]);
      return;
    }
    const lower = q.toLowerCase();
    const localMatches = POPULAR_CITIES.filter((c) =>
      c.name.toLowerCase().includes(lower),
    ).slice(0, 5);
    setCityResults(localMatches);
  }, [cityQuery]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    if (!name.trim()) return setSubmitError("Please enter your name.");
    if (!EMAIL_RE.test(email.trim()))
      return setSubmitError("Please enter a valid email address.");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(birthDate))
      return setSubmitError("Please select your birth date.");

    setBusy(true);
    try {
      const res = await redeemGiftVoucher(
        token,
        {
          name: name.trim(),
          gender,
          birthDate,
          birthTime: unknownBirthTime ? undefined : birthTime,
          unknownBirthTime,
          city: city || cityQuery.trim() || "Singapore",
          longitude,
          timezone,
          lifeContext: lifeContext.trim() || undefined,
          language: "en",
        },
        email.trim().toLowerCase(),
        marketingConsent,
      );
      setClaimed({ productName: res.productName, email: res.email });
    } catch (err: any) {
      setSubmitError(err?.message || "Could not claim this gift. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <main className="relative z-20 max-w-2xl mx-auto px-4 py-20 text-center">
        <Loader2 className="w-7 h-7 animate-spin text-brand-gold mx-auto" />
        <p className="text-sm text-text-dim mt-3">Opening your gift...</p>
      </main>
    );
  }

  if (loadError || !voucher) {
    return (
      <main className="relative z-20 max-w-xl mx-auto px-4 py-16 text-center space-y-4">
        <div className="w-12 h-12 rounded-full bg-rose-500/15 border border-rose-500/35 flex items-center justify-center mx-auto">
          <Gift className="w-6 h-6 text-rose-300" />
        </div>
        <h1 className="font-display text-2xl sm:text-3xl text-text-main">
          Gift Link Unavailable
        </h1>
        <p className="text-sm text-text-dim">{loadError}</p>
        <Link
          to="/shop"
          className="inline-flex items-center justify-center px-5 py-2.5 rounded-sm bg-brand-gold text-bg-dark text-sm font-semibold"
        >
          Visit the Shop
        </Link>
      </main>
    );
  }

  if (claimed) {
    return (
      <main className="relative z-20 max-w-xl mx-auto px-4 py-14">
        <div className="rounded-2xl border border-emerald-500/40 bg-bg-panel p-7 sm:p-9 text-center space-y-5 shadow-2xl">
          <div className="w-14 h-14 rounded-full bg-emerald-500/15 border border-emerald-500/40 flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-7 h-7 text-emerald-400" />
          </div>
          <h1 className="font-display text-2xl sm:text-3xl text-text-main">
            Your Report Is Being Crafted
          </h1>
          <p className="text-sm text-text-dim leading-relaxed">
            Your personalized <strong className="text-text-main">{claimed.productName}</strong> is now generating and will be emailed to{" "}
            <strong className="text-brand-gold">{claimed.email}</strong> within minutes.
          </p>
          <div className="rounded-sm border border-border-main bg-bg-dark/60 p-4 text-xs text-text-dim leading-relaxed">
            Want to store your PDF forever for future re-downloads? Create a free{" "}
            <Link to="/account" className="text-brand-gold underline font-medium">
              Customer Account
            </Link>{" "}
            with <strong className="text-text-main">{claimed.email}</strong>.
          </div>
        </div>
      </main>
    );
  }

  if (voucher.redeemed) {
    return (
      <main className="relative z-20 max-w-xl mx-auto px-4 py-16 text-center space-y-4">
        <div className="w-12 h-12 rounded-full bg-brand-gold/15 border border-brand-gold/40 flex items-center justify-center mx-auto">
          <CheckCircle2 className="w-6 h-6 text-brand-gold" />
        </div>
        <h1 className="font-display text-2xl sm:text-3xl text-text-main">
          This Gift Has Already Been Claimed
        </h1>
        <p className="text-sm text-text-dim leading-relaxed">
          Check your email inbox for your <strong className="text-text-main">{voucher.productName}</strong> PDF, or sign in to your free{" "}
          <Link to="/account" className="text-brand-gold underline font-medium">
            Customer Account
          </Link>{" "}
          to download it anytime.
        </p>
      </main>
    );
  }

  const isXmas = voucher.theme === "christmas";
  const showFocusField = voucher.tier === "annual" || voucher.tier === "bundle_2027";

  return (
    <main className="relative z-20 max-w-2xl mx-auto px-4 sm:px-6 py-10 sm:py-12 space-y-6">
      {/* Festive Gift Header */}
      <div
        className={`rounded-2xl border p-6 sm:p-7 text-center space-y-3 shadow-2xl ${
          isXmas
            ? "border-[#2e8555]/60 bg-gradient-to-br from-[#0d2a1d] via-[#133827] to-[#0a2117]"
            : "border-brand-gold/45 bg-gradient-to-br from-[#1f1b13] via-[#191a21] to-[#131820]"
        }`}
      >
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-brand-gold/15 border border-brand-gold/50 text-[11px] font-bold uppercase tracking-widest text-brand-gold">
          {isXmas ? <Gift className="w-3.5 h-3.5" /> : <Sparkles className="w-3.5 h-3.5" />}
          <span>{isXmas ? "Christmas Gift · Paid in Full" : "A Gift For You · Paid in Full"}</span>
        </div>

        <h1 className="font-display text-3xl sm:text-4xl text-[#f7f4ed] leading-tight">
          {voucher.productName}
        </h1>

        <p className="text-sm text-[#d4dfd8]">
          Gifted by <strong className="text-brand-gold">{voucher.senderName}</strong> ·{" "}
          <span className="font-semibold text-emerald-300">$0.00 to claim</span>
        </p>

        {voucher.message && (
          <blockquote className="max-w-lg mx-auto mt-3 rounded-xl border border-brand-gold/30 bg-black/25 px-5 py-4 text-sm italic text-[#f5f2eb] leading-relaxed whitespace-pre-line">
            &ldquo;{voucher.message}&rdquo;
          </blockquote>
        )}
      </div>

      {/* Recipient Birth Details Form */}
      <form
        onSubmit={handleSubmit}
        className="rounded-xl border border-border-main bg-bg-panel p-6 sm:p-7 space-y-5 shadow-xl"
      >
        <div>
          <h2 className="font-display text-xl text-text-main">
            Enter Your Birth Details
          </h2>
          <p className="text-xs text-text-dim mt-1">
            We calibrate your chart to True Solar Time and email your completed PDF within minutes. No payment card required.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className="block text-xs text-text-dim mb-1">Your Name</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Sarah"
              className="w-full rounded-sm border border-border-main bg-bg-dark px-3 py-2 text-sm text-text-main focus:outline-none focus:border-brand-gold"
            />
          </div>
          <div>
            <label className="block text-xs text-text-dim mb-1">Email (PDF Delivery)</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-sm border border-border-main bg-bg-dark px-3 py-2 text-sm text-text-main focus:outline-none focus:border-brand-gold"
            />
          </div>
          <div>
            <label className="block text-xs text-text-dim mb-1">Birth Date</label>
            <input
              type="date"
              required
              value={birthDate}
              onChange={(e) => setBirthDate(e.target.value)}
              className="w-full rounded-sm border border-border-main bg-bg-dark px-3 py-2 text-sm text-text-main focus:outline-none focus:border-brand-gold"
            />
          </div>
          <div>
            <label className="block text-xs text-text-dim mb-1">Gender at Birth</label>
            <div className="grid grid-cols-2 gap-2">
              {(["F", "M"] as const).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setGender(g)}
                  className={`py-2 rounded-sm border text-xs font-medium transition-colors ${
                    gender === g
                      ? "border-brand-gold bg-brand-gold/15 text-brand-gold"
                      : "border-border-main bg-bg-dark text-text-dim hover:text-text-main"
                  }`}
                >
                  {g === "F" ? "Female" : "Male"}
                </button>
              ))}
            </div>
          </div>
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs text-text-dim">Birth Time</label>
              <label className="inline-flex items-center gap-1 text-[11px] text-text-dim cursor-pointer">
                <input
                  type="checkbox"
                  checked={unknownBirthTime}
                  onChange={(e) => setUnknownBirthTime(e.target.checked)}
                  className="accent-brand-gold"
                />
                Unknown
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
            <label className="block text-xs text-text-dim mb-1">
              Birth City (for True Solar Time)
            </label>
            <div className="relative">
              <MapPin className="w-3.5 h-3.5 text-text-dim absolute left-3 top-2.5 pointer-events-none" />
              <input
                type="text"
                value={cityQuery || city}
                onChange={(e) => {
                  setCityQuery(e.target.value);
                  setCity(e.target.value);
                }}
                placeholder="e.g. Singapore, Melbourne, London"
                className="w-full rounded-sm border border-border-main bg-bg-dark pl-8 pr-3 py-2 text-sm text-text-main focus:outline-none focus:border-brand-gold"
              />
            </div>
            {cityResults.length > 0 && (
              <div className="absolute z-30 mt-1 w-full rounded-sm border border-border-main bg-bg-panel shadow-xl max-h-44 overflow-auto">
                {cityResults.map((c) => (
                  <button
                    key={c.name}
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

        {showFocusField && (
          <div>
            <label className="block text-xs font-medium text-text-main mb-1">
              What would you like your 2027 forecast to focus on?{" "}
              <span className="text-text-dim font-normal">(Optional)</span>
            </label>
            <textarea
              rows={3}
              maxLength={800}
              value={lifeContext}
              onChange={(e) => setLifeContext(e.target.value)}
              placeholder="Share any key decisions or goals for 2027 — e.g., timing a career pivot or business launch, relocating abroad, navigating a relationship milestone, or pacing major financial commitments."
              className="w-full rounded-sm border border-border-main bg-bg-dark px-3 py-2 text-xs text-text-main leading-relaxed placeholder:text-text-dim/70 focus:outline-none focus:border-brand-gold"
            />
          </div>
        )}

        <label className="flex items-start gap-2.5 cursor-pointer pt-1">
          <input
            type="checkbox"
            checked={marketingConsent}
            onChange={(e) => setMarketingConsent(e.target.checked)}
            className="mt-0.5 rounded border-border-main bg-bg-dark accent-brand-gold"
          />
          <span className="text-[11.5px] text-text-dim leading-relaxed">
            Optional: Send me seasonal BaZi timing notes and blog essays from Scripting Destiny (unsubscribe anytime).
          </span>
        </label>

        {submitError && (
          <div className="rounded-sm border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-300">
            {submitError}
          </div>
        )}

        <button
          type="submit"
          disabled={busy}
          className="w-full min-h-[48px] rounded-sm bg-brand-gold text-bg-dark font-semibold text-sm hover:brightness-105 transition-all disabled:opacity-60 inline-flex items-center justify-center gap-2"
        >
          {busy ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Starting Your Report...</span>
            </>
          ) : (
            <span>Claim Gift &amp; Generate My Report ($0.00) →</span>
          )}
        </button>

        <p className="text-center text-[11px] text-text-dim">
          Gift code <code className="text-brand-gold">{voucher.token}</code> · Single-use · Already paid in full
        </p>
      </form>
    </main>
  );
}
