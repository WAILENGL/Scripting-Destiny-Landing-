/**
 * Title and description of every page with a fixed address: the one place they are written.
 * GitHub Pages can only answer 200 for files that exist, so the build (vite.config.ts) writes a copy of index.html for each path below, with its own
 * title, description and canonical address, plus sitemap.xml. Any other address still works through 404.html, but search engines ignore it.
 * Adding a public route? Add it here too.
 */
export const SITE_URL = "https://scriptingdestiny.com";

export interface PageMeta {
  title: string;
  description: string;
  /** Personal or one-off pages: they load normally, but stay out of search results and the sitemap. */
  noindex?: true;
}

export const PAGES = {
  "/": {
    title: "Scripting Destiny — Know your nature. Time your moves.",
    description:
      "Enter your birth date and discover your BaZi Day Master: your natural strengths, element balance and the 10-year cycles that shape your best timing.",
  },
  "/shop": {
    title: "BaZi Reports, 2027 Annual Forecasts & Consultations — Scripting Destiny",
    description:
      "Commission your True Solar Time Life Strategy Blueprint, 2027 Annual BaZi Forecast, Holiday Clarity Bundle, or 7-Day Private Email Consultation.",
  },
  "/shop/life-blueprint": {
    title: "Personal BaZi Reading & Life Strategy Report (PDF) — Scripting Destiny",
    description:
      "A BaZi report written for your Four Pillars and computed to True Solar Time: your core wiring, element balance and 10-year luck cycles. PDF by email within minutes.",
  },
  "/shop/2027-annual-forecast": {
    title: "2027 BaZi Annual Forecast, Month by Month — Scripting Destiny",
    description:
      "Your personal 2027 BaZi forecast: when to push, pivot, consolidate or play defense in each solar month, calibrated to your True Solar Time birth chart.",
  },
  "/shop/holiday-bundle": {
    title: "2027 Complete Clarity Bundle: BaZi Dossier + Forecast — Scripting Destiny",
    description:
      "The 24-page Full Life Strategy Dossier together with your personal 2027 Annual BaZi Forecast: the long-range map and the month-by-month playbook in one bundle.",
  },
  "/survey": {
    title: "Life Clarity & Timing Inquiry — Scripting Destiny",
    description:
      "Share your perspective on life clarity, personal crossroads, and timing to help shape the Scripting Destiny experience.",
  },
  "/privacy": {
    title: "Privacy & Birth Data Protection Policy — Scripting Destiny",
    description:
      "Comprehensive global privacy and birth data protection policy for Scripting Destiny, compliant with EU/UK GDPR, Singapore PDPA, and US/California (CCPA/CPRA) standards.",
  },
  "/terms": {
    title: "Terms of Service & End User Agreement — Scripting Destiny",
    description:
      "Official Terms of Service, Digital Report & Consultation Terms, End User License Agreement (EULA), and Data Use Terms for Scripting Destiny.",
  },
  "/account": {
    title: "My Account & Reports — Scripting Destiny",
    description:
      "Access your saved BaZi chart, unlimited PDF report downloads, order history, and returning-customer loyalty credits.",
    noindex: true,
  },
  "/download": {
    title: "Download Your BaZi Reading — Scripting Destiny",
    description: "Download your personal BaZi reading as a PDF.",
    noindex: true,
  },
  "/confirmed": {
    title: "Confirmation Successful — Scripting Destiny",
    description: "Your place on the Scripting Destiny early access waitlist is confirmed.",
    noindex: true,
  },
} as const satisfies Record<string, PageMeta>;

export type PagePath = keyof typeof PAGES;
export const PAGE_PATHS = Object.keys(PAGES) as PagePath[];

const metaOf = (path: PagePath): PageMeta => PAGES[path];
const urlOf = (path: PagePath) => SITE_URL + path;
const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Browser-tab title while moving around inside the app. Addresses not listed above use their section's title. */
export function titleFor(pathname: string): string {
  const path = pathname.replace(/\/+$/, "") || "/";
  if (Object.hasOwn(PAGES, path)) return metaOf(path as PagePath).title;
  return metaOf(path.startsWith("/shop/") ? "/shop" : "/").title;
}

/** index.html with this page's own title, description and canonical address. */
export function pageHtml(template: string, path: PagePath): string {
  const { title, description, noindex } = metaOf(path);
  const t = esc(title);
  const d = esc(description);
  const tags = [
    `<title>${t}</title>`,
    `<meta name="description" content="${d}" />`,
    ...(noindex ? [`<meta name="robots" content="noindex" />`] : []),
    `<link rel="canonical" href="${urlOf(path)}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="Scripting Destiny" />`,
    `<meta property="og:url" content="${urlOf(path)}" />`,
    `<meta property="og:title" content="${t}" />`,
    `<meta property="og:description" content="${d}" />`,
    `<meta name="twitter:card" content="summary" />`,
  ].join("\n    ");
  const head = /<title>[^<]*<\/title>\s*<meta name="description" content="[^"]*" \/>/;
  if (!head.test(template)) throw new Error("index.html: expected <title> directly followed by the description");
  return template.replace(head, () => tags);
}

export function sitemapXml(): string {
  const urls = PAGE_PATHS.filter((p) => !metaOf(p).noindex).map((p) => `  <url><loc>${urlOf(p)}</loc></url>`);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>\n`;
}
