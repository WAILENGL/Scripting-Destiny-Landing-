import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import {
  COOKIE_CONSENT_KEY,
  COOKIE_SETTINGS_EVENT,
  META_PIXEL_ID,
  getCookieConsent,
  getCookiePreferences,
  hasMarketingConsent,
  isStrictConsentRegion,
  openCookieSettings,
  setCookieConsent,
  setCookiePreferences,
  trackEvent,
  trackInitiateCheckout,
  trackPurchase,
  trackSurveySubmission,
} from "@/lib/analytics";

describe("GDPR Cookie Consent, Google Consent Mode v2 & Meta Pixel", () => {
  let tzSpy: ReturnType<typeof vi.spyOn>;
  let mockTimeZone = "Europe/London";

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    mockTimeZone = "Europe/London";
    const origResolved = Intl.DateTimeFormat.prototype.resolvedOptions;
    tzSpy = vi.spyOn(Intl.DateTimeFormat.prototype, "resolvedOptions").mockImplementation(function (this: Intl.DateTimeFormat) {
      return { ...origResolved.call(this), timeZone: mockTimeZone };
    });
    window.gtag = vi.fn();
    delete window.fbq;
    delete window._fbq;
    Object.defineProperty(navigator, "globalPrivacyControl", {
      value: false,
      configurable: true,
    });
  });

  afterEach(() => {
    tzSpy?.mockRestore();
    localStorage.clear();
    sessionStorage.clear();
    delete window.gtag;
    delete window.fbq;
    delete window._fbq;
    Object.defineProperty(navigator, "globalPrivacyControl", {
      value: false,
      configurable: true,
    });
  });

  it("returns null when no consent preference has been recorded and enforces strict prior opt-in in EEA/UK", () => {
    expect(isStrictConsentRegion()).toBe(true);
    expect(getCookieConsent()).toBeNull();
    expect(getCookiePreferences()).toBeNull();
    expect(hasMarketingConsent()).toBe(false);
  });

  it("allows opt-out default outside EEA/UK while respecting Decline and GPC", () => {
    mockTimeZone = "Asia/Singapore";
    expect(isStrictConsentRegion()).toBe(false);
    expect(getCookiePreferences()).toBeNull();
    expect(hasMarketingConsent()).toBe(true);

    // Explicit opt-out stops Meta Pixel immediately
    const mockFbq = vi.fn();
    window.fbq = mockFbq;
    setCookieConsent("denied");
    expect(hasMarketingConsent()).toBe(false);
    expect(mockFbq).toHaveBeenCalledWith("consent", "revoke");

    // Global Privacy Control overrides default-on marketing even without saved preference
    localStorage.clear();
    Object.defineProperty(navigator, "globalPrivacyControl", {
      value: true,
      configurable: true,
    });
    expect(hasMarketingConsent()).toBe(false);
  });

  it("blocks GA4 and Meta Pixel events until consent is explicitly granted", () => {
    trackEvent("calculate_bazi", { element: "Wood" });
    trackInitiateCheckout({
      tier: "premium",
      tierName: "Full Reading",
      value: 49.99,
      currency: "USD",
      source: "shop_direct",
      hasDiscount: false,
    });

    expect(window.gtag).not.toHaveBeenCalled();
    expect(window.fbq).toBeUndefined();

    setCookieConsent("denied");
    expect(window.gtag).toHaveBeenCalledWith(
      "consent",
      "update",
      expect.objectContaining({
        analytics_storage: "denied",
        ad_storage: "denied",
        ad_user_data: "denied",
        ad_personalization: "denied",
      }),
    );
    expect(hasMarketingConsent()).toBe(false);
  });

  it("supports granular preferences (analytics on, marketing off)", () => {
    setCookiePreferences({ analytics: true, marketing: false });

    expect(getCookieConsent()).toBe("granted");
    expect(hasMarketingConsent()).toBe(false);
    expect(window.fbq).toBeUndefined();

    trackEvent("generate_lead", { method: "waitlist" });
    expect(window.gtag).toHaveBeenCalledWith("event", "generate_lead", { method: "waitlist" });
  });

  it("initializes Meta Pixel with ID 1463195326016269 and deduplicates Purchase conversions when marketing is granted", () => {
    const mockFbq = vi.fn();
    window.fbq = mockFbq;

    setCookiePreferences({ analytics: true, marketing: true });
    expect(META_PIXEL_ID).toBe("1463195326016269");
    expect(localStorage.getItem(COOKIE_CONSENT_KEY)).toBe(
      JSON.stringify({ analytics: true, marketing: true }),
    );
    expect(mockFbq).toHaveBeenCalledWith("consent", "grant");

    trackPurchase({
      orderKey: "intake-123:premium",
      tier: "premium",
      tierName: "Full Reading",
      value: 49.99,
      currency: "USD",
    });
    // Repeat call with same orderKey must be deduplicated
    trackPurchase({
      orderKey: "intake-123:premium",
      tier: "premium",
      tierName: "Full Reading",
      value: 49.99,
      currency: "USD",
    });

    const purchaseCalls = mockFbq.mock.calls.filter((c) => c[0] === "track" && c[1] === "Purchase");
    expect(purchaseCalls).toHaveLength(1);
    expect(purchaseCalls[0]?.[2]).toEqual(
      expect.objectContaining({
        value: 49.99,
        currency: "USD",
        content_ids: ["premium"],
      }),
    );
  });

  it("automatically disables Meta Pixel when Global Privacy Control (GPC) is enabled", () => {
    Object.defineProperty(navigator, "globalPrivacyControl", {
      value: true,
      configurable: true,
    });
    const mockFbq = vi.fn();
    window.fbq = mockFbq;

    setCookiePreferences({ analytics: true, marketing: true });

    expect(hasMarketingConsent()).toBe(false);
    expect(getCookiePreferences()).toEqual({ analytics: true, marketing: false });
    expect(mockFbq).toHaveBeenCalledWith("consent", "revoke");
  });

  it("dispatches open-cookie-settings event so users can withdraw consent anytime", () => {
    const listener = vi.fn();
    window.addEventListener(COOKIE_SETTINGS_EVENT, listener);

    openCookieSettings();
    expect(listener).toHaveBeenCalledTimes(1);

    window.removeEventListener(COOKIE_SETTINGS_EVENT, listener);
  });

  it("fires Meta Pixel Lead and GA4 generate_lead on Tally survey submission with deduplication", () => {
    const mockFbq = vi.fn();
    window.fbq = mockFbq;

    // Blocked before consent
    trackSurveySubmission({ formId: "Ge6Deo", language: "en", submissionId: "sub-0" });
    expect(mockFbq).not.toHaveBeenCalled();
    expect(window.gtag).not.toHaveBeenCalled();

    setCookiePreferences({ analytics: true, marketing: true });

    trackSurveySubmission({ formId: "Ge6Deo", language: "en", submissionId: "sub-1" });
    // Duplicate submissionId should be ignored
    trackSurveySubmission({ formId: "Ge6Deo", language: "en", submissionId: "sub-1" });

    const leadCalls = mockFbq.mock.calls.filter((c) => c[0] === "track" && c[1] === "Lead");
    expect(leadCalls).toHaveLength(1);
    expect(leadCalls[0]?.[2]).toEqual({
      content_name: "life_clarity_survey",
      content_category: "survey",
      form_id: "Ge6Deo",
      language: "en",
    });

    expect(window.gtag).toHaveBeenCalledWith(
      "event",
      "generate_lead",
      expect.objectContaining({
        event_label: "survey",
        method: "tally_survey",
        form_id: "Ge6Deo",
        language: "en",
      }),
    );
  });
});
