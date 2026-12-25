import { readFileSync } from "node:fs";
import { QueryClient } from "@tanstack/react-query";
import { createRouter, rootRouteId } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";

import { routeTree } from "@/routeTree.gen";
import { PAGE_PATHS, PAGES, pageHtml, sitemapXml, titleFor } from "@/seo/pages";

const template = readFileSync("index.html", "utf8");
const parse = (html: string) => new DOMParser().parseFromString(html, "text/html");

describe("pages search engines can list", () => {
  it("only lists addresses the app has a page for", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });
    for (const path of PAGE_PATHS) expect(router.matchRoutes(path).at(-1)?.routeId, path).not.toBe(rootRouteId);
  });

  it("covers every public route with a fixed address", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });
    const fixed = Object.keys(router.routesByPath).filter((p) => !p.includes("$") && p !== "/about"); // /about only redirects to /#how
    expect(PAGE_PATHS).toEqual(expect.arrayContaining(fixed.map((p) => p.replace(/(.)\/$/, "$1"))));
  });

  it("gives each page one title, description and canonical address of its own", () => {
    for (const path of PAGE_PATHS) {
      const doc = parse(pageHtml(template, path));
      expect(doc.querySelectorAll("title")).toHaveLength(1);
      expect(doc.title).toBe(PAGES[path].title);
      expect(doc.querySelectorAll('meta[name="description"]')).toHaveLength(1);
      expect(doc.querySelector('meta[name="description"]')?.getAttribute("content")).toBe(PAGES[path].description);
      expect(doc.querySelector('link[rel="canonical"]')?.getAttribute("href")).toBe(`https://scriptingdestiny.com${path}`);
    }
    expect(new Set(PAGE_PATHS.map((p) => PAGES[p].title)).size).toBe(PAGE_PATHS.length);
  });

  it("keeps the order-key script ahead of every analytics tag", () => {
    const html = pageHtml(template, "/shop");
    expect(html.indexOf('id="order-link-key"')).toBeGreaterThan(0);
    expect(html.indexOf('id="order-link-key"')).toBeLessThan(html.indexOf("dataLayer"));
  });

  it("keeps personal pages out of search results and the sitemap", () => {
    const xml = sitemapXml();
    for (const path of ["/account", "/download", "/confirmed"] as const) {
      expect(pageHtml(template, path)).toContain('name="robots" content="noindex"');
      expect(xml).not.toContain(`${path}<`);
    }
    expect(pageHtml(template, "/shop")).not.toContain("noindex");
    expect(xml).toContain("<loc>https://scriptingdestiny.com/shop/life-blueprint</loc>");
  });

  it("titles addresses that have no page of their own by section", () => {
    expect(titleFor("/shop/")).toBe(PAGES["/shop"].title);
    expect(titleFor("/shop/gift/abc")).toBe(PAGES["/shop"].title);
    expect(titleFor("/constructor")).toBe(PAGES["/"].title);
  });
});
