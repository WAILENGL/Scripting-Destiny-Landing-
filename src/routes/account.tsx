import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  Download,
  FileText,
  KeyRound,
  Lock,
  LogOut,
  Mail,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from "lucide-react";
import logo from "@/assets/logo.png";
import { ThemeToggle } from "@/components/site/ThemeToggle";
import {
  accountReportDownloadUrl,
  clearCustomerSession,
  formatMoney,
  getCustomerPortal,
  getIntakeDetails,
  loginCustomerPassword,
  recallCustomerSession,
  requestAccountCode,
  setCustomerPassword,
  TIER_INFO,
  verifyAccountCode,
  type CustomerPortalData,
  type IntakeDetails,
} from "@/shop/orders";

export const Route = createFileRoute("/account")({
  validateSearch: (
    search: Record<string, unknown>,
  ): { intake?: string } => ({
    intake: typeof search.intake === "string" ? search.intake : undefined,
  }),
  head: () => ({
    meta: [
      { title: "My Account & Reports — Scripting Destiny" },
      {
        name: "description",
        content:
          "Access your saved BaZi chart, unlimited PDF report downloads, order history, and returning-customer loyalty credits.",
      },
    ],
  }),
  component: AccountPortalPage,
});

function AccountPortalPage() {
  const { intake } = Route.useSearch();
  const validIntake = intake && /^[0-9a-f]{32}$/i.test(intake) ? intake : undefined;

  const [sessionToken, setSessionToken] = useState<string | null>(() =>
    typeof window !== "undefined" ? recallCustomerSession() : null,
  );
  const [portal, setPortal] = useState<CustomerPortalData | null>(null);
  const [loadingPortal, setLoadingPortal] = useState(Boolean(sessionToken));
  const [intakePreview, setIntakePreview] = useState<IntakeDetails | null>(null);

  const [authTab, setAuthTab] = useState<"code" | "password">("code");
  const [email, setEmail] = useState("");
  const [codeSent, setCodeSent] = useState(false);
  const [code, setCode] = useState("");
  const [accountMarketingOptIn, setAccountMarketingOptIn] = useState(false);
  const [password, setPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [proofBy, setProofBy] = useState<"password" | "code">("password"); // how an existing password is replaced
  const [proof, setProof] = useState("");
  const [proofCodeSent, setProofCodeSent] = useState(false);
  const [downloading, setDownloading] = useState<string | null>(null);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [passwordSavedMsg, setPasswordSavedMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!validIntake) return;
    let alive = true;
    getIntakeDetails(validIntake)
      .then((details) => {
        if (!alive || !details) return;
        setIntakePreview(details);
        if (details.email) setEmail((prev) => prev || details.email);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [validIntake]);

  useEffect(() => {
    if (!sessionToken) {
      setPortal(null);
      setLoadingPortal(false);
      return;
    }
    let alive = true;
    setLoadingPortal(true);
    getCustomerPortal(sessionToken)
      .then((data) => {
        if (!alive) return;
        setPortal(data);
        setError(null);
      })
      .catch(() => {
        if (!alive) return;
        clearCustomerSession();
        setSessionToken(null);
        setPortal(null);
      })
      .finally(() => {
        if (alive) setLoadingPortal(false);
      });
    return () => {
      alive = false;
    };
  }, [sessionToken]);

  // Someone sent here from a particular chart goes back to that one (it holds the upgrade credit), as long as it is theirs.
  const linkedIntake =
    validIntake && portal && (portal.orders.some((o) => o.intakeId === validIntake) || portal.reports.some((r) => r.id === validIntake))
      ? validIntake
      : undefined;

  const handleRequestCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await requestAccountCode(email.trim(), validIntake);
      setEmail(res.email);
      setCodeSent(true);
    } catch (err: any) {
      setError(err?.message || "Could not send verification code.");
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await verifyAccountCode(email.trim(), code.trim(), validIntake, accountMarketingOptIn);
      setSessionToken(res.token);
      setCode("");
      setCodeSent(false);
    } catch (err: any) {
      setError(err?.message || "Invalid or expired code.");
    } finally {
      setBusy(false);
    }
  };

  const handlePasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await loginCustomerPassword(email.trim(), password);
      setSessionToken(res.token);
      setPassword("");
    } catch (err: any) {
      setError(err?.message || "Invalid email or password.");
    } finally {
      setBusy(false);
    }
  };

  const handleDownload = async (downloadPath: string) => {
    if (!sessionToken) return;
    setDownloadError(null);
    setDownloading(downloadPath);
    try {
      window.location.assign(await accountReportDownloadUrl(downloadPath, sessionToken));
    } catch (err: any) {
      setDownloadError(err?.message || "The download could not be started. Please try again.");
    } finally {
      setDownloading(null);
    }
  };

  // No password yet, or the customer forgot it: an emailed code proves it is them.
  const needsCode = !portal?.hasPassword || proofBy === "code";

  const handleSendProofCode = async () => {
    if (!portal) return;
    setError(null);
    setPasswordSavedMsg(null);
    setBusy(true);
    try {
      await requestAccountCode(portal.email);
      setProofCodeSent(true);
    } catch (err: any) {
      setError(err?.message || "Could not send the code.");
    } finally {
      setBusy(false);
    }
  };

  const handleSetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sessionToken) return;
    setError(null);
    setPasswordSavedMsg(null);
    setBusy(true);
    try {
      const res = await setCustomerPassword(
        sessionToken,
        newPassword,
        needsCode ? { code: proof.trim() } : { currentPassword: proof },
      );
      setNewPassword("");
      setProof("");
      setProofCodeSent(false);
      setProofBy("password");
      if (res.token) setSessionToken(res.token);
      setPasswordSavedMsg("Password saved. You can now sign in with email + password anytime.");
      setPortal((p) => (p ? { ...p, hasPassword: true } : p));
    } catch (err: any) {
      setError(err?.message || "Could not update password.");
    } finally {
      setBusy(false);
    }
  };

  const handleSignOut = () => {
    clearCustomerSession();
    setSessionToken(null);
    setPortal(null);
  };

  const tierLabel = (tier: string) => {
    if (tier === "free") return "Free BaZi Blueprint";
    if (tier === "standard" || tier === "premium" || tier === "consult") return TIER_INFO[tier].name;
    return tier;
  };

  return (
    <div className="min-h-screen bg-bg-dark text-text-main flex flex-col">
      <header className="sticky top-0 z-40 border-b border-border-main bg-bg-dark/90 backdrop-blur-md">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <Link to="/" className="flex items-center gap-2.5 shrink-0 transition-opacity hover:opacity-90">
            <img src={logo} alt="Scripting Destiny" className="h-8 w-auto" />
          </Link>
          <div className="flex items-center gap-3 sm:gap-4">
            <Link
              to="/shop"
              search={portal?.latestIntakeId ? { intake: portal.latestIntakeId } : validIntake ? { intake: validIntake } : {}}
              className="text-xs font-medium text-text-dim hover:text-brand-gold transition-colors"
            >
              Reports Shop
            </Link>
            <Link
              to="/survey"
              className="hidden sm:inline-block text-xs font-medium text-text-dim hover:text-brand-gold transition-colors"
            >
              Free Blueprint
            </Link>
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-10 sm:py-14">
        {loadingPortal ? (
          <div className="rounded-sm border border-border-main bg-bg-panel p-10 text-center text-sm text-text-dim">
            Loading your Scripting Destiny portal...
          </div>
        ) : portal && sessionToken ? (
          <div className="space-y-8">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-border-main pb-6">
              <div>
                <p className="text-[11px] uppercase tracking-[0.2em] text-brand-gold font-semibold">
                  Customer Portal
                </p>
                <h1 className="font-display text-3xl font-normal text-text-main mt-1">
                  Welcome back, {portal.name}
                </h1>
                <p className="text-sm text-text-dim mt-1">{portal.email}</p>
              </div>
              <button
                type="button"
                onClick={handleSignOut}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-sm border border-border-main text-xs font-medium text-text-dim hover:text-text-main hover:border-brand-gold/50 transition-colors self-start"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Sign Out</span>
              </button>
            </div>

            {portal.loyalty.isReturning && portal.loyalty.loyaltyDiscountCents > 0 && (
              <div className="rounded-sm border border-brand-gold/40 bg-brand-gold/5 p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div className="flex items-start gap-3">
                  <Sparkles className="w-5 h-5 text-brand-gold shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <p className="text-sm font-semibold text-text-main">
                      Returning Member Credit Active: {formatMoney(portal.loyalty.loyaltyDiscountCents, "USD")} Off
                    </p>
                    <p className="text-xs text-text-dim mt-0.5">
                      Automatically applied at checkout on future readings and annual forecasts.
                    </p>
                  </div>
                </div>
                <Link
                  to="/shop"
                  search={portal.latestIntakeId ? { intake: portal.latestIntakeId } : {}}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-sm bg-brand-gold text-bg-dark text-xs font-semibold hover:brightness-105 transition-all shrink-0"
                >
                  <span>Explore Upgrades</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </Link>
              </div>
            )}

            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-xl font-normal text-text-main flex items-center gap-2">
                  <FileText className="w-5 h-5 text-brand-gold" aria-hidden="true" />
                  <span>Your BaZi Reports (Unlimited Downloads)</span>
                </h2>
              </div>
              {portal.reports.length === 0 ? (
                <div className="rounded-sm border border-border-main bg-bg-panel p-6 text-sm text-text-dim">
                  No reports found for this email yet.{" "}
                  <Link to="/survey" className="text-brand-gold hover:underline">
                    Take the 60-second survey
                  </Link>{" "}
                  for your Free BaZi Blueprint, or{" "}
                  <Link to="/shop" className="text-brand-gold hover:underline">
                    commission a full reading
                  </Link>
                  .
                </div>
              ) : (
                <div className="grid gap-3">
                  {downloadError && <p role="alert" className="text-xs text-red-400">{downloadError}</p>}
                  {portal.reports.map((rep, idx) => (
                    <div
                      key={`${rep.kind}-${rep.id}-${rep.tier}-${idx}`}
                      className="rounded-sm border border-border-main bg-bg-panel p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
                    >
                      <div>
                        <p className="text-sm font-semibold text-text-main">{tierLabel(rep.tier)}</p>
                        <p className="text-xs text-text-dim mt-0.5">
                          Prepared {new Date(rep.createdAt).toLocaleDateString()}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDownload(rep.downloadPath)}
                        disabled={downloading === rep.downloadPath}
                        className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-sm bg-brand-gold text-bg-dark text-xs font-semibold hover:brightness-105 transition-all shrink-0"
                      >
                        <Download className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{downloading === rep.downloadPath ? "Preparing..." : "Download PDF"}</span>
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {portal.savedChart && portal.latestIntakeId && (
              <section className="rounded-sm border border-border-main bg-bg-panel p-5 sm:p-6 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div>
                    <h2 className="font-display text-lg font-normal text-text-main">Saved Birth Chart</h2>
                    <p className="text-xs text-text-dim mt-1">
                      {portal.savedChart.name} · {portal.savedChart.birthDate} ·{" "}
                      {portal.savedChart.unknownBirthTime ? "Unknown Birth Time (3 Pillars)" : portal.savedChart.birthTime}{" "}
                      · {portal.savedChart.city || "Location unknown"}
                    </p>
                  </div>
                  <Link
                    to="/shop"
                    search={{ intake: linkedIntake ?? portal.latestIntakeId }}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-gold hover:underline shrink-0"
                  >
                    <span>Upgrade with Saved Details</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </section>
            )}

            <section className="rounded-sm border border-border-main bg-bg-panel p-5 sm:p-6 space-y-4">
              <div className="flex items-start gap-3">
                <ShieldCheck className="w-5 h-5 text-brand-gold shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <h2 className="font-display text-lg font-normal text-text-main">
                    {portal.hasPassword ? "Update Your Password" : "Optional: Set a Password for Extra Privacy"}
                  </h2>
                  <p className="text-xs text-text-dim mt-1 leading-relaxed">
                    {portal.hasPassword
                      ? "Your account is password-protected. You can update your password below."
                      : "You can keep signing in with 15-minute email codes, or set a password below to protect your readings even on shared devices."}
                  </p>
                </div>
              </div>

              {passwordSavedMsg && (
                <p className="text-xs text-emerald-400 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{passwordSavedMsg}</span>
                </p>
              )}
              {error && <p className="text-xs text-red-400">{error}</p>}

              {needsCode && !proofCodeSent ? (
                <div className="space-y-2">
                  <p className="text-xs text-text-dim">First, we will email a 6-digit code to {portal.email} to confirm it is you.</p>
                  <button
                    type="button"
                    onClick={handleSendProofCode}
                    disabled={busy}
                    className="px-4 py-2.5 rounded-sm border border-brand-gold/60 text-brand-gold text-xs font-semibold hover:bg-brand-gold/10 transition-colors disabled:opacity-50"
                  >
                    {busy ? "Sending..." : "Email Me a Code"}
                  </button>
                </div>
              ) : (
              <form onSubmit={handleSetPassword} className="flex flex-col gap-3 max-w-md">
                <input
                  type={needsCode ? "text" : "password"}
                  inputMode={needsCode ? "numeric" : undefined}
                  autoComplete={needsCode ? "one-time-code" : "current-password"}
                  pattern={needsCode ? "\\s*[0-9]{6}\\s*" : undefined}
                  required
                  value={proof}
                  onChange={(e) => setProof(e.target.value)}
                  aria-label={needsCode ? "6-digit code from your email" : "Current password"}
                  placeholder={needsCode ? "6-digit code from your email" : "Current password"}
                  className="rounded-sm border border-border-main bg-bg-dark px-3.5 py-2.5 text-sm text-text-main placeholder:text-text-dim focus:outline-none focus:border-brand-gold"
                />
                <input
                  type="password"
                  minLength={8}
                  maxLength={128}
                  autoComplete="new-password"
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  aria-label="New password"
                  placeholder="New password (minimum 8 characters)"
                  className="rounded-sm border border-border-main bg-bg-dark px-3.5 py-2.5 text-sm text-text-main placeholder:text-text-dim focus:outline-none focus:border-brand-gold"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="px-4 py-2.5 rounded-sm border border-brand-gold/60 text-brand-gold text-xs font-semibold hover:bg-brand-gold/10 transition-colors disabled:opacity-50"
                >
                  {busy ? "Saving..." : portal.hasPassword ? "Change Password" : "Set Password"}
                </button>
                {!needsCode && (
                  <button
                    type="button"
                    onClick={() => { setProofBy("code"); setProof(""); }}
                    className="self-start text-xs text-text-dim hover:text-brand-gold underline"
                  >
                    Forgot it? Use an emailed code instead
                  </button>
                )}
              </form>
              )}
            </section>
          </div>
        ) : (
          <div className="max-w-md mx-auto rounded-sm border border-border-main bg-bg-panel p-7 sm:p-8 space-y-6 shadow-2xl">
            <div className="space-y-2 text-center">
              <p className="text-[11px] uppercase tracking-[0.2em] text-brand-gold font-semibold">
                {intakePreview ? "Claim Your Free Account" : "Customer Portal"}
              </p>
              <h1 className="font-display text-2xl sm:text-3xl font-normal text-text-main">
                {intakePreview ? `Save Your Chart, ${intakePreview.input.name}` : "Access Your BaZi Reports"}
              </h1>
              <p className="text-xs sm:text-sm text-text-dim leading-relaxed">
                {intakePreview
                  ? "Verify your email once to unlock unlimited anytime PDF downloads and returning-member discounts on future readings."
                  : "Sign in to download your past reports anytime, view your saved chart, and access member discounts."}
              </p>
            </div>

            {intakePreview && (
              <div className="rounded-sm border border-brand-gold/30 bg-brand-gold/5 p-3.5 text-xs text-text-dim flex items-center gap-2.5">
                <UserCheck className="w-4 h-4 text-brand-gold shrink-0" aria-hidden="true" />
                <span>
                  Pre-filled from your intake link (<strong className="text-text-main">{intakePreview.email}</strong>)
                </span>
              </div>
            )}

            <div className="grid grid-cols-2 rounded-sm border border-border-main p-1 bg-bg-dark">
              <button
                type="button"
                onClick={() => {
                  setAuthTab("code");
                  setError(null);
                }}
                className={`py-2 text-xs font-semibold rounded-sm transition-colors inline-flex items-center justify-center gap-1.5 ${
                  authTab === "code" ? "bg-brand-gold text-bg-dark" : "text-text-dim hover:text-text-main"
                }`}
              >
                <Mail className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Email Code</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthTab("password");
                  setError(null);
                }}
                className={`py-2 text-xs font-semibold rounded-sm transition-colors inline-flex items-center justify-center gap-1.5 ${
                  authTab === "password" ? "bg-brand-gold text-bg-dark" : "text-text-dim hover:text-text-main"
                }`}
              >
                <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Password</span>
              </button>
            </div>

            {error && (
              <div className="rounded-sm border border-red-500/40 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-300">
                {error}
              </div>
            )}

            {authTab === "code" ? (
              !codeSent ? (
                <form onSubmit={handleRequestCode} className="space-y-4">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium text-text-dim">Email Address</label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full rounded-sm border border-border-main bg-bg-dark px-3.5 py-2.5 text-sm text-text-main placeholder:text-text-dim focus:outline-none focus:border-brand-gold"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full min-h-[46px] rounded-sm bg-brand-gold text-bg-dark font-semibold text-sm hover:brightness-105 transition-all disabled:opacity-50"
                  >
                    {busy ? "Sending Code..." : "Send 6-Digit Sign-In Code"}
                  </button>
                  <p className="text-[11px] text-center text-text-dim">
                    Single-use code expires in 15 minutes for your privacy.
                  </p>
                </form>
              ) : (
                <form onSubmit={handleVerifyCode} className="space-y-4">
                  <p className="text-xs text-text-dim">
                    We sent a 6-digit code to <strong className="text-text-main">{email}</strong>.
                  </p>
                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium text-text-dim">6-Digit Code</label>
                    <input
                      type="text"
                      inputMode="numeric"
                      pattern="\d{6}"
                      maxLength={6}
                      required
                      value={code}
                      onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                      placeholder="123456"
                      className="w-full rounded-sm border border-border-main bg-bg-dark px-3.5 py-2.5 text-center font-mono text-lg tracking-[0.35em] text-text-main placeholder:text-text-dim focus:outline-none focus:border-brand-gold"
                    />
                  </div>
                  <label className="flex items-start gap-2.5 cursor-pointer text-left">
                    <input
                      type="checkbox"
                      checked={accountMarketingOptIn}
                      onChange={(e) => setAccountMarketingOptIn(e.target.checked)}
                      className="mt-0.5 rounded border-border-main bg-bg-dark accent-brand-gold"
                    />
                    <span className="text-[11.5px] leading-relaxed text-text-dim">
                      Yes, send me seasonal BaZi timing notes, new articles, and subscriber-only reading discounts (unsubscribe anytime).
                    </span>
                  </label>
                  <button
                    type="submit"
                    disabled={busy || code.length !== 6}
                    className="w-full min-h-[46px] rounded-sm bg-brand-gold text-bg-dark font-semibold text-sm hover:brightness-105 transition-all disabled:opacity-50"
                  >
                    {busy ? "Verifying..." : "Verify & Open Portal"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCodeSent(false);
                      setCode("");
                    }}
                    className="w-full text-xs text-text-dim hover:text-brand-gold transition-colors"
                  >
                    Use a different email or resend code
                  </button>
                </form>
              )
            ) : (
              <form onSubmit={handlePasswordLogin} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-text-dim">Email Address</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full rounded-sm border border-border-main bg-bg-dark px-3.5 py-2.5 text-sm text-text-main placeholder:text-text-dim focus:outline-none focus:border-brand-gold"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-text-dim">Password</label>
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Your password"
                    className="w-full rounded-sm border border-border-main bg-bg-dark px-3.5 py-2.5 text-sm text-text-main placeholder:text-text-dim focus:outline-none focus:border-brand-gold"
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full min-h-[46px] rounded-sm bg-brand-gold text-bg-dark font-semibold text-sm hover:brightness-105 transition-all disabled:opacity-50 inline-flex items-center justify-center gap-2"
                >
                  <KeyRound className="w-4 h-4" aria-hidden="true" />
                  <span>{busy ? "Signing In..." : "Sign In with Password"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthTab("code");
                    setError(null);
                  }}
                  className="w-full text-xs text-text-dim hover:text-brand-gold transition-colors text-center"
                >
                  Forgot password? Sign in with a 6-digit email code →
                </button>
              </form>
            )}
          </div>
        )}
      </main>

      <footer className="border-t border-border-main/70 py-6 px-4 sm:px-6 text-center">
        <div className="max-w-4xl mx-auto space-y-2">
          <p className="text-xs text-text-dim">
            Need assistance with your account, reports, or have feedback to share? Contact our team at{" "}
            <a
              href="mailto:support@scriptingdestiny.com"
              className="text-brand-gold hover:underline font-medium"
            >
              support@scriptingdestiny.com
            </a>
            .
          </p>
          <p className="text-[11px] text-text-dim/80">
            Reports are provided for reflective and personal planning purposes only.{" "}
            <Link to="/terms" className="hover:text-brand-gold underline underline-offset-2">
              Terms of Service
            </Link>{" "}
            ·{" "}
            <Link to="/privacy" className="hover:text-brand-gold underline underline-offset-2">
              Privacy Policy
            </Link>
          </p>
        </div>
      </footer>
    </div>
  );
}
