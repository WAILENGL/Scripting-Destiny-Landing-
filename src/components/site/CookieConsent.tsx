import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Cookie, X } from "lucide-react";
import {
  COOKIE_SETTINGS_EVENT,
  getCookieConsent,
  setCookieConsent,
  type CookieConsentChoice,
} from "@/lib/analytics";
import { useLanguage } from "@/hooks/useLanguage";

export function CookieConsent() {
  const { t } = useLanguage();
  const [visible, setVisible] = useState(false);
  const [currentChoice, setCurrentChoice] = useState<CookieConsentChoice | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("view") === "chart-result") return;

    const existing = getCookieConsent();
    setCurrentChoice(existing);
    if (existing === null) {
      setVisible(true);
    }

    const handleOpenSettings = () => {
      setCurrentChoice(getCookieConsent());
      setVisible(true);
    };

    window.addEventListener(COOKIE_SETTINGS_EVENT, handleOpenSettings);
    return () => window.removeEventListener(COOKIE_SETTINGS_EVENT, handleOpenSettings);
  }, []);

  if (!visible) return null;

  const handleChoice = (choice: CookieConsentChoice) => {
    setCookieConsent(choice);
    setCurrentChoice(choice);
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
            {currentChoice !== null && (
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

          {currentChoice !== null && (
            <p className="mt-1.5 text-[11px] font-medium text-accent">
              {currentChoice === "granted" ? t.cookies.statusGranted : t.cookies.statusDenied}
            </p>
          )}

          <div className="mt-3.5 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2">
            <button
              type="button"
              onClick={() => handleChoice("denied")}
              className="inline-flex h-9 items-center justify-center rounded-full border border-border bg-secondary/70 px-5 text-xs sm:text-sm font-medium text-foreground transition hover:bg-secondary cursor-pointer"
            >
              {t.cookies.decline}
            </button>
            <button
              type="button"
              onClick={() => handleChoice("granted")}
              className="inline-flex h-9 items-center justify-center rounded-full border border-accent bg-accent px-5 text-xs sm:text-sm font-semibold text-accent-foreground transition hover:brightness-110 cursor-pointer"
            >
              {t.cookies.accept}
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
}
