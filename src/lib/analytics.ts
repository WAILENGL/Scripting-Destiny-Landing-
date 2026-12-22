interface FbqFn {
  (...args: unknown[]): void;
  callMethod?: (...args: unknown[]) => void;
  queue?: unknown[][];
  push?: (...args: unknown[]) => void;
  loaded?: boolean;
  version?: string;
}

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
    fbq?: FbqFn;
    _fbq?: FbqFn;
  }
}

export const GA_MEASUREMENT_ID = "G-PH70NM11Q5";
export const META_PIXEL_ID = "1463195326016269";
export const COOKIE_CONSENT_KEY = "sd-cookie-consent-v2";
export const LEGACY_COOKIE_CONSENT_KEY = "sd-cookie-consent";
export const COOKIE_SETTINGS_EVENT = "sd-open-cookie-settings";
export const COOKIE_CONSENT_CHANGE_EVENT = "sd-cookie-consent-change";

const TRACKED_PURCHASES_KEY = "sd-tracked-purchases";
const TRACKED_SURVEYS_KEY = "sd-tracked-surveys";

export type CookieConsentChoice = "granted" | "denied";

export interface CookieConsentPreferences {
  analytics: boolean;
  marketing: boolean;
}

/**
 * Returns true if the visitor appears to be in an EEA / UK / Switzerland strict prior-opt-in timezone.
 * Outside EEA/UK (e.g. US, Singapore, Malaysia, Australia), an opt-out privacy model applies unless GPC is active.
 */
export function isStrictConsentRegion(): boolean {
  if (typeof Intl === "undefined" || typeof Intl.DateTimeFormat !== "function") return false;
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
    if (!tz) return false;
    return (
      tz.startsWith("Europe/") ||
      tz === "Atlantic/Reykjavik" ||
      tz === "Atlantic/Canary" ||
      tz === "Atlantic/Faroe" ||
      tz === "Atlantic/Madeira" ||
      tz === "Atlantic/Azores" ||
      tz === "Arctic/Longyearbyen"
    );
  } catch {
    return false;
  }
}

/**
 * Returns true if the visitor's browser is broadcasting a Global Privacy Control (GPC) signal
 * (11 CCR § 7025 / California CPRA opt-out preference signal).
 */
export function isGlobalPrivacyControlEnabled(): boolean {
  if (typeof navigator === "undefined") return false;
  return (
    (navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl === true
  );
}

/**
 * Returns true if the visitor has explicitly saved v2 (analytics + marketing) preferences.
 */
export function hasSavedV2Preferences(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return localStorage.getItem(COOKIE_CONSENT_KEY) !== null;
  } catch {
    return false;
  }
}

/**
 * Returns the visitor's stored granular cookie preferences, or null if no choice has been recorded.
 * Always enforces marketing = false when Global Privacy Control (GPC) is enabled.
 */
export function getCookiePreferences(): CookieConsentPreferences | null {
  if (typeof window === "undefined") return null;
  const gpc = isGlobalPrivacyControlEnabled();
  try {
    const rawV2 = localStorage.getItem(COOKIE_CONSENT_KEY);
    if (rawV2) {
      const parsed = JSON.parse(rawV2) as Partial<CookieConsentPreferences>;
      if (typeof parsed.analytics === "boolean" && typeof parsed.marketing === "boolean") {
        return {
          analytics: parsed.analytics,
          marketing: gpc ? false : parsed.marketing,
        };
      }
    }
    const legacy = localStorage.getItem(LEGACY_COOKIE_CONSENT_KEY);
    if (legacy === "granted" || legacy === "denied") {
      return {
        analytics: legacy === "granted",
        marketing: false,
      };
    }
  } catch {
    // Ignore storage read errors
  }
  return null;
}

/**
 * Returns the visitor's analytics consent status, or null if no choice has been recorded.
 */
export function getCookieConsent(): CookieConsentChoice | null {
  const prefs = getCookiePreferences();
  if (!prefs) return null;
  return prefs.analytics ? "granted" : "denied";
}

/**
 * Returns true when analytics tracking is active: explicitly granted, or visitor is outside strict EEA/UK opt-in
 * regions and has not opted out.
 */
export function hasAnalyticsConsent(): boolean {
  const prefs = getCookiePreferences();
  if (prefs) return prefs.analytics;
  return !isStrictConsentRegion();
}

/**
 * Returns true when Meta Pixel / marketing cookies are allowed:
 * - Never when Global Privacy Control (GPC) is enabled
 * - If preferences were saved, follows prefs.marketing
 * - Otherwise requires prior opt-in in EEA/UK strict regions, and defaults allowed (opt-out) elsewhere
 */
export function hasMarketingConsent(): boolean {
  if (isGlobalPrivacyControlEnabled()) return false;
  const prefs = getCookiePreferences();
  if (prefs) return prefs.marketing === true;
  return !isStrictConsentRegion();
}

/**
 * Expires cookies matching the given prefixes across the current hostname and parent domain.
 */
function clearCookiesByPrefix(prefixes: string[]): void {
  if (typeof document === "undefined" || typeof window === "undefined") return;
  const hostParts = window.location.hostname.split(".");
  const domains = ["", window.location.hostname];
  if (hostParts.length >= 2) {
    domains.push(`.${hostParts.slice(-2).join(".")}`);
  }
  const cookies = document.cookie.split(";");
  for (const raw of cookies) {
    const name = raw.split("=")[0]?.trim();
    if (!name || !prefixes.some((p) => name === p || name.startsWith(p))) continue;
    for (const domain of domains) {
      const domainAttr = domain ? `; domain=${domain}` : "";
      document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/${domainAttr}`;
    }
  }
}

/**
 * Lazily injects and initializes the Meta Pixel script only after marketing consent is granted.
 */
function ensureMetaPixelLoaded(): boolean {
  if (typeof window === "undefined" || typeof document === "undefined") return false;
  if (isGlobalPrivacyControlEnabled()) return false;

  if (typeof window.fbq === "function") {
    window.fbq("consent", "grant");
    window.fbq("track", "PageView");
    return false;
  }

  const fbq: FbqFn = function () {
    if (fbq.callMethod) {
      // eslint-disable-next-line prefer-rest-params, prefer-spread
      fbq.callMethod.apply(fbq, arguments as unknown as unknown[]);
    } else {
      // eslint-disable-next-line prefer-rest-params
      fbq.queue?.push(arguments as unknown as unknown[]);
    }
  };
  fbq.push = fbq;
  fbq.loaded = true;
  fbq.version = "2.0";
  fbq.queue = [];
  window.fbq = fbq;
  if (!window._fbq) window._fbq = fbq;

  const script = document.createElement("script");
  script.async = true;
  script.src = "https://connect.facebook.net/en_US/fbevents.js";
  const firstScript = document.getElementsByTagName("script")[0];
  if (firstScript?.parentNode) {
    firstScript.parentNode.insertBefore(script, firstScript);
  } else {
    document.head.appendChild(script);
  }

  window.fbq("init", META_PIXEL_ID);
  window.fbq("track", "PageView");
  return true;
}

/**
 * Saves granular analytics & marketing preferences, updates Google Consent Mode v2,
 * and activates or revokes the Meta Pixel accordingly.
 */
export function setCookiePreferences(prefs: CookieConsentPreferences): void {
  if (typeof window === "undefined") return;
  const effective: CookieConsentPreferences = {
    analytics: Boolean(prefs.analytics),
    marketing: isGlobalPrivacyControlEnabled() ? false : Boolean(prefs.marketing),
  };

  try {
    localStorage.setItem(COOKIE_CONSENT_KEY, JSON.stringify(effective));
    localStorage.setItem(LEGACY_COOKIE_CONSENT_KEY, effective.analytics ? "granted" : "denied");
  } catch {
    // Ignore storage write errors
  }

  if (typeof window.gtag === "function") {
    window.gtag("consent", "update", {
      ad_storage: "denied",
      ad_user_data: "denied",
      ad_personalization: "denied",
      analytics_storage: effective.analytics ? "granted" : "denied",
      functionality_storage: "granted",
      security_storage: "granted",
    });
  }

  if (!effective.analytics) {
    clearCookiesByPrefix(["_ga", "_gid"]);
  }

  if (effective.marketing) {
    ensureMetaPixelLoaded();
  } else {
    if (typeof window.fbq === "function") {
      window.fbq("consent", "revoke");
    }
    clearCookiesByPrefix(["_fbp", "_fbc"]);
  }

  window.dispatchEvent(new CustomEvent(COOKIE_CONSENT_CHANGE_EVENT, { detail: effective }));
}

/**
 * Convenience helper to accept or decline both analytics and marketing cookies together.
 */
export function setCookieConsent(choice: CookieConsentChoice): void {
  const granted = choice === "granted";
  setCookiePreferences({ analytics: granted, marketing: granted });
}

/**
 * Opens the Cookie Settings / Your Privacy Choices banner from any footer link or legal page.
 */
export function openCookieSettings(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(COOKIE_SETTINGS_EVENT));
}

/**
 * Dispatches a custom GA4 event safely only when gtag is loaded and analytics consent is active.
 */
export function trackEvent(eventName: string, params?: Record<string, unknown>): void {
  if (
    typeof window !== "undefined" &&
    typeof window.gtag === "function" &&
    hasAnalyticsConsent()
  ) {
    window.gtag("event", eventName, params);
  }
}

/**
 * Reads Meta Pixel browser identifiers (_fbp / _fbc cookies or fbclid URL param)
 * for server-side Conversions API (CAPI) attribution — only when marketing consent is active.
 */
export function getMetaBrowserIds(): { fbp?: string; fbc?: string; sourceUrl?: string } | undefined {
  if (typeof window === "undefined" || !hasMarketingConsent()) return undefined;
  const readCookie = (name: string): string | undefined => {
    try {
      const m = document.cookie.match(new RegExp(`(?:^|;\\s*)${name}=([^;]+)`));
      return m?.[1] ? decodeURIComponent(m[1]).trim() : undefined;
    } catch {
      return undefined;
    }
  };
  const fbp = readCookie("_fbp");
  let fbc = readCookie("_fbc");
  if (!fbc) {
    try {
      const fbclid = new URLSearchParams(window.location.search).get("fbclid")?.trim();
      if (fbclid) fbc = `fb.1.${Date.now()}.${fbclid}`;
    } catch {
      // ignore
    }
  }
  const sourceUrl = window.location.href.split("#")[0];
  return {
    ...(fbp ? { fbp } : {}),
    ...(fbc ? { fbc } : {}),
    ...(sourceUrl ? { sourceUrl } : {}),
  };
}

/**
 * Dispatches a standard Meta Pixel event safely only when marketing consent is granted and GPC is off.
 * Optional eventID enables exact deduplication with server-side Conversions API (CAPI) events.
 */
export function trackMetaEvent(
  eventName: string,
  params?: Record<string, unknown>,
  eventID?: string,
): void {
  if (typeof window === "undefined" || !hasMarketingConsent()) return;
  if (typeof window.fbq !== "function") {
    ensureMetaPixelLoaded();
  }
  if (typeof window.fbq === "function") {
    if (eventID) {
      window.fbq("track", eventName, params || {}, { eventID });
    } else if (params) {
      window.fbq("track", eventName, params);
    } else {
      window.fbq("track", eventName);
    }
  }
}

/**
 * Fires a Meta Pixel PageView on client-side SPA route transitions when marketing consent is granted.
 */
export function trackMetaPageView(): void {
  trackMetaEvent("PageView");
}

/**
 * Tracks lead generation (waitlist signup) across GA4 and Meta Pixel.
 */
export function trackLead(source: "calculator" | "landing_footer", withSubstack: boolean): void {
  trackEvent("generate_lead", {
    event_category: "lead",
    event_label: source,
    method: "waitlist",
    with_substack: withSubstack,
  });
  trackMetaEvent("Lead", {
    content_name: source,
    content_category: "waitlist",
  });
}

/**
 * Tracks a completed Tally survey submission on /survey across GA4 and Meta Pixel (Lead).
 * Deduplicates per submissionId so duplicate postMessage deliveries never double-count.
 * Strictly excludes PII, birth details, and survey response contents.
 */
export function trackSurveySubmission(opts: {
  formId: string;
  language: "en" | "zh";
  submissionId?: string | undefined;
}): void {
  if (typeof window === "undefined") return;
  if (opts.submissionId) {
    try {
      const raw = sessionStorage.getItem(TRACKED_SURVEYS_KEY);
      const seen: string[] = raw ? JSON.parse(raw) : [];
      if (seen.includes(opts.submissionId)) return;
      seen.push(opts.submissionId);
      sessionStorage.setItem(TRACKED_SURVEYS_KEY, JSON.stringify(seen.slice(-20)));
    } catch {
      // Proceed even if storage is unavailable
    }
  }

  trackEvent("generate_lead", {
    event_category: "lead",
    event_label: "survey",
    method: "tally_survey",
    form_id: opts.formId,
    language: opts.language,
  });
  trackMetaEvent("Lead", {
    content_name: "life_clarity_survey",
    content_category: "survey",
    form_id: opts.formId,
    language: opts.language,
  });
}

/**
 * Tracks when a visitor calculates their free BaZi Day Master chart.
 */
export function trackChartCalculation(dayMasterHanzi?: string, element?: string): void {
  trackEvent("calculate_bazi", {
    event_category: "engagement",
    day_master: dayMasterHanzi,
    element: element,
  });
  trackMetaEvent("ViewContent", {
    content_name: "Free BaZi Chart",
    content_category: "calculator",
  });
}

/**
 * Generates a unique event ID for browser Pixel <-> server CAPI deduplication.
 */
export function generateMetaEventId(prefix: string): string {
  try {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
      return `${prefix}_${crypto.randomUUID()}`;
    }
  } catch {
    // fallback below
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Tracks product/tier selection (AddToCart) across GA4 and Meta Pixel.
 * Since Scripting Destiny uses a direct-to-Stripe flow with no cart page,
 * we fire AddToCart when a visitor chooses a product or reading tier.
 */
export function trackAddToCart(opts: {
  tier: string;
  tierName: string;
  value?: number;
  currency?: string;
  source: string;
}): void {
  const currency = (opts.currency || "USD").toUpperCase();
  trackEvent("add_to_cart", {
    currency,
    ...(typeof opts.value === "number" ? { value: opts.value } : {}),
    source: opts.source,
    items: [
      {
        item_id: opts.tier,
        item_name: opts.tierName,
        ...(typeof opts.value === "number" ? { price: opts.value } : {}),
        quantity: 1,
      },
    ],
  });
  trackMetaEvent("AddToCart", {
    content_ids: [opts.tier],
    content_name: opts.tierName,
    content_type: "product",
    num_items: 1,
    ...(typeof opts.value === "number" ? { value: opts.value, currency } : {}),
  });
}

/**
 * Tracks checkout initiation in /shop across GA4 and Meta Pixel (InitiateCheckout).
 * Returns the eventId so callers can forward it to the backend CAPI call for exact deduplication.
 */
export function trackInitiateCheckout(opts: {
  tier: string;
  tierName: string;
  value?: number;
  currency?: string;
  source: string;
  hasDiscount: boolean;
  eventId?: string;
}): string {
  const currency = (opts.currency || "USD").toUpperCase();
  const eventId = opts.eventId || generateMetaEventId("ic");
  trackEvent("checkout_started", {
    tier: opts.tier,
    source: opts.source,
    has_discount: opts.hasDiscount,
    ...(typeof opts.value === "number" ? { value: opts.value, currency } : {}),
  });
  trackMetaEvent(
    "InitiateCheckout",
    {
      content_ids: [opts.tier],
      content_name: opts.tierName,
      content_type: "product",
      num_items: 1,
      ...(typeof opts.value === "number" ? { value: opts.value, currency } : {}),
    },
    eventId,
  );
  return eventId;
}

/**
 * Tracks a confirmed Stripe purchase across GA4 and Meta Pixel (Purchase),
 * deduplicated per orderKey so page refreshes never double-count revenue.
 */
export function trackPurchase(opts: {
  orderKey: string;
  tier: string;
  tierName: string;
  value: number;
  currency?: string;
}): void {
  if (typeof window === "undefined") return;
  try {
    const raw = localStorage.getItem(TRACKED_PURCHASES_KEY);
    const seen: string[] = raw ? JSON.parse(raw) : [];
    if (seen.includes(opts.orderKey)) return;
    seen.push(opts.orderKey);
    localStorage.setItem(TRACKED_PURCHASES_KEY, JSON.stringify(seen.slice(-20)));
  } catch {
    // Proceed even if storage is unavailable
  }

  const currency = (opts.currency || "USD").toUpperCase();
  trackEvent("purchase", {
    transaction_id: opts.orderKey,
    value: opts.value,
    currency,
    items: [{ item_id: opts.tier, item_name: opts.tierName, price: opts.value, quantity: 1 }],
  });
  trackMetaEvent(
    "Purchase",
    {
      value: opts.value,
      currency,
      content_ids: [opts.tier],
      content_name: opts.tierName,
      content_type: "product",
      num_items: 1,
    },
    opts.orderKey,
  );
}
