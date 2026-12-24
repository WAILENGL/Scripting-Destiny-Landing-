import { readFileSync } from "node:fs";
import { describe, it, expect, beforeEach, vi } from "vitest";
import {
  getIntakeDetails, getOrderSummary, ownedReportHref, rememberCustomerSession, startCheckout, startDirectCheckout, type IntakeDetails,
} from "@/shop/orders";

const ID = "a".repeat(32);
const KEY = "K".repeat(43);
const OTHER = "o".repeat(43);
const html = readFileSync("index.html", "utf8");
const script = /<script id="order-link-key">([\s\S]*?)<\/script>/.exec(html)![1]!;
const open = (url: string) => { window.history.replaceState({}, "", url); new Function(script)(); return window.location.href; };
const stored = () => sessionStorage.getItem(`sd_order_key:${ID}`);

let calls: Array<{ url: string; headers: Record<string, string> }>;
const respond = (status: number, body: unknown) => {
  calls = [];
  vi.stubGlobal("fetch", vi.fn(async (url: string, init: RequestInit = {}) => {
    calls.push({ url, headers: (init.headers || {}) as Record<string, string> });
    return new Response(JSON.stringify(body), { status });
  }));
};

beforeEach(() => { sessionStorage.clear(); localStorage.clear(); window.history.replaceState({}, "", "/"); });

describe("emailed order links", () => {
  it("runs before every analytics tag", () => {
    const at = html.indexOf('id="order-link-key"');
    for (const tag of ["fbevents.js", "googletagmanager.com", "gtag("]) expect(at).toBeLessThan(html.indexOf(tag));
  });
  it("moves the key into this tab and cleans the address", () => {
    expect(open(`/shop?intake=${ID}#k=${KEY}`)).toMatch(new RegExp(`/shop\\?intake=${ID}$`));
    expect(stored()).toBe(KEY);
  });
  it("keeps the key the browser already has", () => {
    sessionStorage.setItem(`sd_order_key:${ID}`, OTHER);
    open(`/shop?intake=${ID}#k=${KEY}`);
    expect(stored()).toBe(OTHER);
  });
  it("drops a malformed key and leaves ordinary anchors alone", () => {
    expect(open(`/shop?intake=${ID}#k=<bad>`)).not.toContain("#k=");
    expect(stored()).toBeNull();
    expect(open("/#pricing")).toContain("#pricing");
  });
});

describe("opening an order", () => {
  it("sends the key and the signed-in session, never in the URL", async () => {
    sessionStorage.setItem(`sd_order_key:${ID}`, KEY);
    rememberCustomerSession("sd_cust_x");
    respond(200, { url: "https://checkout.stripe.com/x", orders: [] });
    await getIntakeDetails(ID);
    await getOrderSummary(ID);
    await startCheckout(ID, "premium");
    expect(calls).toHaveLength(3);
    for (const c of calls) {
      expect(c.headers["X-Order-Key"]).toBe(KEY);
      expect(c.headers["Authorization"]).toBe("Bearer sd_cust_x");
      expect(c.url).not.toContain(KEY);
    }
  });
  it("adds no header without a key, so it still works against the API as it is today", async () => {
    respond(404, {});
    expect(await getIntakeDetails(ID)).toBeNull();
    expect(calls[0]!.headers).toEqual({});
  });
  it("remembers the key of a new purchase", async () => {
    respond(200, { url: "https://checkout.stripe.com/x", intakeId: ID, accessKey: KEY });
    await startDirectCheckout({} as never, "a@example.com", false, "premium");
    expect(stored()).toBe(KEY);
  });
  it("sends owners without a download token to sign in", () => {
    const details = (downloadToken?: string) => ({ intakeId: ID, orders: [{ tier: "premium", status: "ready", downloadToken }] }) as unknown as IntakeDetails;
    expect(ownedReportHref(details("tok"), "premium")).toContain("token=tok");
    expect(ownedReportHref(details(), "premium")).toBe(`/account?intake=${ID}`);
  });
});
