import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Cookie, SlidersHorizontal, X } from "lucide-react";
import {
  COOKIE_SETTINGS_EVENT,
  getCookiePreferences,
  hasSavedV2Preferences,
  isGlobalPrivacyControlEnabled,
  setCookiePreferences,
  type CookieConsentPreferences,
} from "@/lib/analytics";
import { useLanguage } from "@/hooks/useLanguage";

export function CookieConsent() {
  const { t } = useLanguage();
  const [visible, setVisible] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [hasSaved, setHasSaved] = useState(false);
  const [gpcActive, setGpcActive] = useState(false);
  const [analyticsEnabled, setAnalyticsEnabled] = useState(true);
  const [marketingEnabled, setMarketingEnabled] = useState(true);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("view") === "chart-result") return;

    const gpc = isGlobalPrivacyControlEnabled();
    setGpcActive(gpc);

    const existing = getCookiePreferences();
    if (!hasSavedV2Preferences()) {
      setHasSaved(false);
      setAnalyticsEnabled(existing ? existing.analytics : true);
      setMarketingEnabled(!gpc);
      setVisible(true);
    } else if (existing) {
      setHasSaved(true);
      setAnalyticsEnabled(existing.analytics);
      setMarketingEnabled(gpc ? false : existing.marketing);
    }

    const handleOpenSettings = () => {
      const latestGpc = isGlobalPrivacyControlEnabled();
      setGpcActive(latestGpc);
      const saved = getCookiePreferences();
      setHasSaved(saved !== null);
      setAnalyticsEnabled(saved ? saved.analytics : false);
      setMarketingEnabled(latestGpc ? false : saved ? saved.marketing : false);
      setExpanded(true);
      setVisible(true);
    };

    window.addEventListener(COOKIE_SETTINGS_EVENT, handleOpenSettings);
    return () => window.removeEventListener(COOKIE_SETTINGS_EVENT, handleOpenSettings);
  }, []);

  if (!visible) return null;

  const applyPreferences = (prefs: CookieConsentPreferences) => {
    setCookiePreferences(prefs);
    setHasSaved(true);
    setAnalyticsEnabled(prefs.analytics);
    setMarketingEnabled(gpcActive ? false : prefs.marketing);
    setExpanded(false);
    setVisible(false);
  };

  return (
    <aside
      role="dialog"
      aria-label={t.cookies.title}
      aria-live="polite"
      className="fixed bottom-4 left-4 right-4 z-[60] mx-auto max-w-2xl rounded-2xl border border-border/80 bg-card/95 p-4 sm:p-5 text-foreground shadow-2xl backdrop-blur-md animate-in fade-in slide-in-from-bottom-4 duration-300"
    >
      <div className="flex items-start gap-3">
        <div className="mt-0.5 hidden sm:flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-accent/30 bg-accent/10 text-accent">
          <Cookie className="h-4 w-4" aria-hidden="true" />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-serif text-base font-medium tracking-tight text-foreground">
              {t.cookies.title}
            </h2>
            {hasSaved && (
              <button
                type="button"
                onClick={() => setVisible(false)}
                aria-label="Close cookie preferences"
                className="rounded-md p-1 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>

          <p className="mt-1 text-xs sm:text-sm leading-relaxed text-muted-foreground">
            {t.cookies.description}{" "}
            <Link
              to="/privacy"
              className="text-foreground underline underline-offset-2 hover:text-accent transition-colors"
            >
              {t.cookies.learnMore}
            </Link>
            .
          </p>

          {gpcActive && (
            <p className="mt-2 rounded-lg border border-accent/30 bg-accent/10 px-2.5 py-1.5 text-[11px] font-medium text-foreground">
              {t.cookies.gpcNotice}
            </p>
          )}

          {expanded && (
            <div className="mt-3 space-y-2 rounded-xl border border-border/70 bg-background/60 p-3 text-xs">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="font-semibold text-foreground">{t.cookies.essentialLabel}</span>
                  <p className="text-muted-foreground mt-0.5">{t.cookies.essentialDesc}</p>
                </div>
                <input
                  type="checkbox"
                  checked
                  disabled
                  aria-label={t.cookies.essentialLabel}
                  className="mt-0.5 h-4 w-4 accent-accent opacity-60"
                />
              </div>

              <label className="flex items-start justify-between gap-3 pt-2 border-t border-border/50 cursor-pointer">
                <div>
                  <span className="font-semibold text-foreground">{t.cookies.analyticsLabel}</span>
                  <p className="text-muted-foreground mt-0.5">{t.cookies.analyticsDesc}</p>
                </div>
                <input
                  type="checkbox"
                  checked={analyticsEnabled}
                  onChange={(e) => setAnalyticsEnabled(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-accent cursor-pointer"
                />
              </label>

              <label
                className={`flex items-start justify-between gap-3 pt-2 border-t border-border/50 ${
                  gpcActive ? "opacity-60 cursor-not-allowed" : "cursor-pointer"
                }`}
              >
                <div>
                  <span className="font-semibold text-foreground">{t.cookies.marketingLabel}</span>
                  <p className="text-muted-foreground mt-0.5">{t.cookies.marketingDesc}</p>
                </div>
                <input
                  type="checkbox"
                  checked={gpcActive ? false : marketingEnabled}
                  disabled={gpcActive}
                  onChange={(e) => setMarketingEnabled(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-accent cursor-pointer disabled:cursor-not-allowed"
                />
              </label>
            </div>
          )}

          <div className="mt-3.5 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2">
            <button
              type="button"
              onClick={() => setExpanded((prev) => !prev)}
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-full px-3 text-xs font-medium text-muted-foreground transition hover:text-foreground cursor-pointer"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t.cookies.customize}</span>
            </button>

            <div className="flex flex-col-reverse sm:flex-row sm:items-center gap-2">
              <button
                type="button"
                onClick={() => applyPreferences({ analytics: false, marketing: false })}
                className="inline-flex h-9 items-center justify-center rounded-full border border-border bg-secondary/70 px-5 text-xs sm:text-sm font-medium text-foreground transition hover:bg-secondary cursor-pointer"
              >
                {t.cookies.decline}
              </button>

              {expanded ? (
                <button
                  type="button"
                  onClick={() =>
                    applyPreferences({
                      analytics: analyticsEnabled,
                      marketing: gpcActive ? false : marketingEnabled,
                    })
                  }
                  className="inline-flex h-9 items-center justify-center rounded-full border border-accent bg-accent px-5 text-xs sm:text-sm font-semibold text-accent-foreground transition hover:brightness-110 cursor-pointer"
                >
                  {t.cookies.save}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => applyPreferences({ analytics: true, marketing: !gpcActive })}
                  className="inline-flex h-9 items-center justify-center rounded-full border border-accent bg-accent px-5 text-xs sm:text-sm font-semibold text-accent-foreground transition hover:brightness-110 cursor-pointer"
                >
                  {t.cookies.accept}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
}
