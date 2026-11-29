declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

export const GA_MEASUREMENT_ID = "G-PH70NM11Q5";
export const COOKIE_CONSENT_KEY = "sd-cookie-consent";
export const COOKIE_SETTINGS_EVENT = "sd-open-cookie-settings";
export const COOKIE_CONSENT_CHANGE_EVENT = "sd-cookie-consent-change";

export type CookieConsentChoice = "granted" | "denied";

/**
 * Returns the visitor's stored analytics consent choice, or null if no choice has been recorded.
 */
export function getCookieConsent(): CookieConsentChoice | null {
  if (typeof window === "undefined") return null;
  try {
    const saved = localStorage.getItem(COOKIE_CONSENT_KEY);
    if (saved === "granted" || saved === "denied") {
      return saved;
    }
  } catch {
    // Ignore storage read errors
  }
  return null;
}

/**
 * Clears any existing Google Analytics cookies (_ga, _ga_*) when consent is declined or withdrawn.
 */
function clearAnalyticsCookies(): void {
  if (typeof document === "undefined" || typeof window === "undefined") return;
  const hostParts = window.location.hostname.split(".");
  const domains = ["", window.location.hostname];
  if (hostParts.length >= 2) {
    domains.push(`.${hostParts.slice(-2).join(".")}`);
  }
  const cookies = document.cookie.split(";");
  for (const raw of cookies) {
    const name = raw.split("=")[0]?.trim();
    if (!name || (!name.startsWith("_ga") && name !== "_gid")) continue;
    for (const domain of domains) {
      const domainAttr = domain ? `; domain=${domain}` : "";
      document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/${domainAttr}`;
    }
  }
}

/**
 * Saves the visitor's analytics cookie preference and updates Google Consent Mode v2.
 */
export function setCookieConsent(choice: CookieConsentChoice): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(COOKIE_CONSENT_KEY, choice);
  } catch {
    // Ignore storage write errors
  }

  if (typeof window.gtag === "function") {
    window.gtag("consent", "update", {
      ad_storage: "denied",
      ad_user_data: "denied",
      ad_personalization: "denied",
      analytics_storage: choice,
      functionality_storage: "granted",
      security_storage: "granted",
    });
  }

  if (choice === "denied") {
    clearAnalyticsCookies();
  }

  window.dispatchEvent(new CustomEvent(COOKIE_CONSENT_CHANGE_EVENT, { detail: choice }));
}

/**
 * Opens the Cookie Settings banner from any footer link or legal page.
 */
export function openCookieSettings(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(COOKIE_SETTINGS_EVENT));
}

/**
 * Dispatches a custom GA4 event safely only when gtag is loaded and analytics consent is granted.
 */
export function trackEvent(eventName: string, params?: Record<string, unknown>) {
  if (
    typeof window !== "undefined" &&
    typeof window.gtag === "function" &&
    getCookieConsent() === "granted"
  ) {
    window.gtag("event", eventName, params);
  }
}

/**
 * Tracks lead generation (waitlist signup) matching GA4 standard lead conversion.
 */
export function trackLead(source: "calculator" | "landing_footer", withSubstack: boolean) {
  trackEvent("generate_lead", {
    event_category: "lead",
    event_label: source,
    method: "waitlist",
    with_substack: withSubstack,
  });
}

/**
 * Tracks when a visitor calculates their BaZi Day Master.
 */
export function trackChartCalculation(dayMasterHanzi?: string, element?: string) {
  trackEvent("calculate_bazi", {
    event_category: "engagement",
    day_master: dayMasterHanzi,
    element: element,
  });
}
