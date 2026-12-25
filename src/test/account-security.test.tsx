import { describe, it, expect, beforeEach, vi } from "vitest";
import { accountReportDownloadUrl, recallCustomerSession, rememberCustomerSession, setCustomerPassword } from "@/shop/orders";

const APP = "https://app.scriptingdestiny.com";
const PATH = "/api/account/reports/paid/abc.pdf?tier=premium";
let calls: Array<{ url: string; init: RequestInit }>;
const respond = (status: number, body: string) => {
  calls = [];
  vi.stubGlobal("fetch", vi.fn(async (url: string, init: RequestInit = {}) => {
    calls.push({ url, init });
    return new Response(body, { status });
  }));
};
beforeEach(() => localStorage.clear());

describe("account report download", () => {
  it("asks for a short-lived link and never puts the session in a URL", async () => {
    respond(200, JSON.stringify({ url: `${PATH}&ticket=t1` }));
    expect(await accountReportDownloadUrl(PATH, "sd_cust_x")).toBe(`${APP}${PATH}&ticket=t1`);
    expect(calls[0]).toMatchObject({ url: APP + PATH, init: { method: "POST", headers: { Authorization: "Bearer sd_cust_x" } } });
    expect(calls[0]!.url).not.toContain("sd_cust_x");
  });
  it("shows the app's own refusal instead of falling back", async () => {
    respond(403, JSON.stringify({ error: "Not yours." }));
    await expect(accountReportDownloadUrl(PATH, "sd_cust_x")).rejects.toThrow("Not yours.");
  });
  it("still works with an app version that has no such links", async () => {
    respond(404, JSON.stringify({ error: "Not found" }));
    expect(await accountReportDownloadUrl(PATH, "sd_cust_x")).toBe(`${APP}${PATH}&session=sd_cust_x`);
  });
});

describe("setting a password", () => {
  it("sends the proof and keeps the new session", async () => {
    rememberCustomerSession("old");
    respond(200, JSON.stringify({ ok: true, hasPassword: true, token: "new" }));
    await setCustomerPassword("old", "a-new-password", { code: "123456" });
    expect(JSON.parse(String(calls[0]!.init.body))).toEqual({ password: "a-new-password", code: "123456" });
    expect(recallCustomerSession()).toBe("new");
  });
});
