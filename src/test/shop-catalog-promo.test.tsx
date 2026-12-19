import type { ReactNode } from "react";
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { FALLBACK_CATALOG, getCatalog, resetCatalogCache, validatePromoCode } from "@/shop/orders";
import { AnnualProductPage } from "@/shop/AnnualProductPage";
import { ShopPage } from "@/shop/ShopPage";

vi.mock("@tanstack/react-router", () => ({
  Link: ({
    children,
    to,
    ...rest
  }: {
    children?: ReactNode;
    to?: string;
    [k: string]: unknown;
  }) => (
    <a href={typeof to === "string" ? to : "#"} {...rest}>
      {children}
    </a>
  ),
}));

const LIVE_CATALOG_RESPONSE = {
  currency: "usd",
  products: [
    {
      tier: "standard",
      name: "Live Standard Blueprint",
      badge: "",
      tagline: "Core Natal",
      summary: "Live standard summary",
      description: "Live standard description",
      sections: ["Live Section A", "Live Section B"],
      priceCents: 1900,
      compareAtCents: null,
      active: true,
      sortOrder: 1,
    },
    {
      tier: "premium",
      name: "Live Full Dossier",
      badge: "CMS Best Seller",
      tagline: "Complete 24-Page",
      summary: "Live premium summary",
      description: "Live premium description",
      sections: ["Live Premium Feature 1", "Live Premium Feature 2"],
      priceCents: 4400,
      compareAtCents: 5500,
      active: true,
      sortOrder: 2,
    },
    // Note: "consult" intentionally omitted in some tests to verify inactive tier hiding
    {
      tier: "annual",
      name: "Live 2027 Annual Forecast",
      badge: "New 2027",
      tagline: "12 Solar Months",
      summary: "Live annual summary",
      description: "Live annual description",
      sections: ["Annual Item 1", "Annual Item 2"],
      priceCents: 3100,
      compareAtCents: 3900,
      active: true,
      sortOrder: 4,
    },
    {
      tier: "bundle_2027",
      name: "Live 2027 Complete Clarity Bundle",
      badge: "Bundle Deal",
      tagline: "Save 25%",
      summary: "Live bundle summary",
      description: "Live bundle full description",
      sections: ["Bundle Deliverable 1", "Bundle Deliverable 2"],
      priceCents: 6500,
      compareAtCents: 8500,
      active: true,
      sortOrder: 5,
    },
  ],
};

function mockJsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("Live CMS Product Catalog & Promo Code APIs", () => {
  beforeEach(() => {
    resetCatalogCache();
    sessionStorage.clear();
    localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    resetCatalogCache();
  });

  it("loads live catalog from /api/orders/catalog and omits missing/inactive tiers", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(mockJsonResponse(LIVE_CATALOG_RESPONSE));

    const catalog = await getCatalog();
    expect(fetchSpy).toHaveBeenCalledWith("https://app.scriptingdestiny.com/api/orders/catalog");
    expect(catalog.fromLiveApi).toBe(true);
    expect(catalog.byTier.premium?.name).toBe("Live Full Dossier");
    expect(catalog.byTier.premium?.priceCents).toBe(4400);
    expect(catalog.byTier.premium?.compareAtCents).toBe(5500);
    expect(catalog.byTier.standard?.badge).toBe("");
    expect(catalog.byTier.standard?.compareAtCents).toBeNull();
    expect(catalog.byTier.consult).toBeUndefined();
    expect(catalog.byTier.annual?.name).toBe("Live 2027 Annual Forecast");
    expect(catalog.byTier.bundle_2027?.name).toBe("Live 2027 Complete Clarity Bundle");
  });

  it("falls back gracefully to hardcoded catalog when /api/orders/catalog fails", async () => {
    vi.spyOn(globalThis, "fetch").mockRejectedValueOnce(new Error("network down"));

    const catalog = await getCatalog();
    expect(catalog.fromLiveApi).toBe(false);
    expect(catalog.byTier.standard?.priceCents).toBe(FALLBACK_CATALOG.byTier.standard?.priceCents);
    expect(catalog.byTier.bundle_2027?.priceCents).toBe(
      FALLBACK_CATALOG.byTier.bundle_2027?.priceCents,
    );
  });

  it("validates promo codes via POST /api/orders/validate-promo and surfaces exact 400 error", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        mockJsonResponse({
          valid: true,
          code: "SAVE20",
          label: "20% off",
          listCents: 6500,
          discountCents: 1300,
          finalCents: 5200,
          currency: "usd",
        }),
      )
      .mockResolvedValueOnce(
        mockJsonResponse({ valid: false, error: "Code SAVE20 applies only to 2027 bundles." }, 400),
      );

    const ok = await validatePromoCode({
      code: "save20",
      tier: "bundle_2027",
      intakeId: "a".repeat(32),
    });
    expect(ok).toEqual({
      valid: true,
      code: "SAVE20",
      label: "20% off",
      listCents: 6500,
      discountCents: 1300,
      finalCents: 5200,
      currency: "usd",
    });
    expect(fetchSpy).toHaveBeenCalledWith(
      "https://app.scriptingdestiny.com/api/orders/validate-promo",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ code: "save20", tier: "bundle_2027", intakeId: "a".repeat(32) }),
      }),
    );

    const bad = await validatePromoCode({ code: "SAVE20", tier: "standard" });
    expect(bad).toEqual({
      valid: false,
      error: "Code SAVE20 applies only to 2027 bundles.",
    });
  });

  it("renders bundle_2027 live CMS copy, tailored single focus field, and promo preview in AnnualProductPage", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith("/api/orders/catalog")) {
        return mockJsonResponse(LIVE_CATALOG_RESPONSE);
      }
      if (url.endsWith("/api/orders/validate-promo")) {
        return mockJsonResponse({
          valid: true,
          code: "CLARITY10",
          label: "$10.00 off",
          listCents: 6500,
          discountCents: 1000,
          finalCents: 5500,
          currency: "usd",
        });
      }
      return mockJsonResponse({});
    });

    render(<AnnualProductPage mode="bundle" />);

    // Live CMS product title, badge, deliverables, and price
    expect(await screen.findByText("Live 2027 Complete Clarity Bundle")).toBeInTheDocument();
    expect(screen.getByText("Bundle Deal")).toBeInTheDocument();
    expect(screen.getByText("Bundle Deliverable 1")).toBeInTheDocument();
    expect(screen.getByText("$65.00 USD")).toBeInTheDocument();

    // Bundle focus field label, placeholder, and helper text (single textarea)
    expect(
      screen.getByText(
        /What would you like both your Natal Blueprint & 2027 Forecast to address\?/i,
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByPlaceholderText(
        /Weighing a career transition or business launch in 2027, navigating a relationship crossroads/i,
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        /Shared across both reports—your Natal Blueprint examines the long-term pattern while your 2027 Forecast maps month-by-month timing\./i,
      ),
    ).toBeInTheDocument();

    // Apply promo code via Enter key and verify price updates
    const promoInput = screen.getByLabelText(/Discount Code/i);
    fireEvent.change(promoInput, { target: { value: "clarity10" } });
    fireEvent.keyDown(promoInput, { key: "Enter", code: "Enter" });

    expect(await screen.findByText("CLARITY10")).toBeInTheDocument();
    expect(screen.getByText("$10.00 off")).toBeInTheDocument();
    expect(screen.getByText(/Continue to Checkout · \$55\.00 USD/i)).toBeInTheDocument();

    // Remove promo code restores original price
    fireEvent.click(screen.getByRole("button", { name: /Remove/i }));
    await waitFor(() => {
      expect(screen.getByText(/Continue to Checkout · \$65\.00 USD/i)).toBeInTheDocument();
    });

    // Typing a birth city does not crash and shows local + geocoded suggestions
    const cityInput = screen.getByPlaceholderText(/e\.g\. Singapore, Melbourne, London/i);
    fireEvent.change(cityInput, { target: { value: "United Kingdom" } });
    expect(await screen.findByText("London, United Kingdom")).toBeInTheDocument();
    fireEvent.click(screen.getByText("London, United Kingdom"));
    expect(cityInput).toHaveValue("London, United Kingdom");
  });

  it("hides inactive tiers and auto-revalidates promo codes on tier switch in ShopPage", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.endsWith("/api/orders/catalog")) {
        return mockJsonResponse(LIVE_CATALOG_RESPONSE);
      }
      if (url.endsWith("/api/orders/config")) {
        return mockJsonResponse({ turnstileSiteKey: null, checkoutEnabled: true });
      }
      if (url.endsWith("/api/orders/validate-promo")) {
        const body = JSON.parse(String(init?.body || "{}"));
        if (body.tier === "premium") {
          return mockJsonResponse({
            valid: true,
            code: "VIP20",
            label: "20% off",
            listCents: 4400,
            discountCents: 880,
            finalCents: 3520,
            currency: "usd",
          });
        }
        return mockJsonResponse(
          { valid: false, error: "Code VIP20 only applies to Full Reading." },
          400,
        );
      }
      return mockJsonResponse({});
    });

    render(<ShopPage surveyUrl="/survey" />);

    // Live CMS titles appear; omitted "consult" tier is hidden
    expect(await screen.findByText("Live Standard Blueprint")).toBeInTheDocument();
    expect(screen.getByText("Live Full Dossier")).toBeInTheDocument();
    expect(screen.queryByText("7-Day Email Consultation")).not.toBeInTheDocument();

    // Select Premium tier
    fireEvent.click(screen.getByRole("button", { name: /Choose Live Full Dossier/i }));

    // Apply promo code
    const promoInput = await screen.findByLabelText(/Discount Code/i);
    fireEvent.change(promoInput, { target: { value: "VIP20" } });
    fireEvent.click(screen.getByRole("button", { name: /^Apply$/i }));

    expect(await screen.findByText("VIP20")).toBeInTheDocument();
    expect(
      screen.getByText(/Continue to Checkout · Live Full Dossier \(\$35\.20 USD\)/i),
    ).toBeInTheDocument();

    // Switch to Standard tier -> promo auto-revalidates, fails with exact server error, and clears
    fireEvent.click(screen.getByRole("button", { name: /Standard · \$19\.00 USD/i }));

    expect(await screen.findByText("Code VIP20 only applies to Full Reading.")).toBeInTheDocument();
    expect(
      screen.getByText(/Continue to Checkout · Live Standard Blueprint \(\$19\.00 USD\)/i),
    ).toBeInTheDocument();
  });
});
