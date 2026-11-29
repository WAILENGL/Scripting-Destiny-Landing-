import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import {
  COOKIE_CONSENT_KEY,
  COOKIE_SETTINGS_EVENT,
  getCookieConsent,
  openCookieSettings,
  setCookieConsent,
  trackEvent,
} from "@/lib/analytics";

describe("GDPR Cookie Consent & Google Consent Mode v2", () => {
  beforeEach(() => {
    localStorage.clear();
    window.gtag = vi.fn();
  });

  afterEach(() => {
    localStorage.clear();
    delete window.gtag;
  });

  it("returns null when no consent preference has been recorded", () => {
    expect(getCookieConsent()).toBeNull();
  });

  it("blocks custom GA4 events until analytics consent is explicitly granted", () => {
    trackEvent("calculate_bazi", { element: "Wood" });
    expect(window.gtag).not.toHaveBeenCalled();

    setCookieConsent("denied");
    trackEvent("calculate_bazi", { element: "Wood" });
    expect(window.gtag).toHaveBeenCalledTimes(1);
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
  });

  it("grants analytics_storage while keeping all ad signals denied when accepted", () => {
    setCookieConsent("granted");

    expect(localStorage.getItem(COOKIE_CONSENT_KEY)).toBe("granted");
    expect(getCookieConsent()).toBe("granted");
    expect(window.gtag).toHaveBeenCalledWith(
      "consent",
      "update",
      expect.objectContaining({
        analytics_storage: "granted",
        ad_storage: "denied",
        ad_user_data: "denied",
        ad_personalization: "denied",
        functionality_storage: "granted",
        security_storage: "granted",
      }),
    );

    trackEvent("generate_lead", { method: "waitlist" });
    expect(window.gtag).toHaveBeenCalledWith("event", "generate_lead", { method: "waitlist" });
  });

  it("dispatches open-cookie-settings event so users can withdraw consent anytime", () => {
    const listener = vi.fn();
    window.addEventListener(COOKIE_SETTINGS_EVENT, listener);

    openCookieSettings();
    expect(listener).toHaveBeenCalledTimes(1);

    window.removeEventListener(COOKIE_SETTINGS_EVENT, listener);
  });
});
