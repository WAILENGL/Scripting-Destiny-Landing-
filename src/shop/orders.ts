/**
 * Client for the paid-reports funnel (server/orders, server/payments/stripe.ts).
 * The intakeId is the customer's access token: keep it in sessionStorage, never in a shareable URL.
 */

import { getActiveSeasonalSale } from './HolidaySaleChrome';
import { getMetaBrowserIds } from '../lib/analytics';

export type PaidTier = 'standard' | 'premium' | 'consult' | 'annual' | 'bundle_2027';

export interface GiftCheckoutPayload {
  isGift: true;
  /** 'voucher' = recipient enters their own birth details via a single-use $0 claim link; 'direct' = gifter enters them now. */
  mode?: 'voucher' | 'direct';
  senderName: string;
  senderEmail: string;
  recipientName: string;
  recipientEmail: string;
  message?: string;
  theme: 'christmas' | 'classic';
  deliverAt?: string;
  deliverTimezone?: string;
  deliverDisplay?: string;
}

export interface ReportDetails {
  name: string;
  gender: 'M' | 'F';
  birthDate: string;
  birthTime?: string;
  unknownBirthTime?: boolean;
  longitude: number;
  timezone: string;
  city: string;
  lifeContext?: string;
  language?: 'en' | 'zh';
}

export interface CatalogProduct {
  tier: PaidTier;
  name: string;
  badge: string;
  tagline: string;
  summary: string;
  description: string;
  sections: string[];
  priceCents: number;
  compareAtCents: number | null;
  active: boolean;
  sortOrder: number;
}

export interface ProductCatalog {
  currency: string;
  products: CatalogProduct[];
  byTier: Partial<Record<PaidTier, CatalogProduct>>;
  /** True when loaded from the live CMS API; false when using hardcoded fallback. */
  fromLiveApi: boolean;
}

export interface PromoValidationSuccess {
  valid: true;
  code: string;
  label: string;
  listCents: number;
  discountCents: number;
  finalCents: number;
  currency: string;
}

export interface PromoValidationFailure {
  valid: false;
  error: string;
}

export type PromoValidationResult = PromoValidationSuccess | PromoValidationFailure;

export interface Prices {
  currency: string;
  standard: number; // cents
  premium: number; // cents
  consult: number; // cents
  annual: number; // cents
  bundle_2027: number; // cents
}

export interface Discount {
  percent: number;
  code: string;
  expiresAt: string;
  redeemed: boolean;
}

export type OrderStatus = 'paid' | 'generating' | 'ready' | 'failed' | 'refunded';

export class OrderError extends Error {
  constructor(message: string, public status: number, public code?: string) {
    super(message);
  }
}

export const TIER_INFO: Record<PaidTier, { name: string; summary: string; sections: string[] }> = {
  standard: {
    name: 'Standard Reading',
    summary: 'An in-depth, AI-written reading of your core chart.',
    sections: ['Elemental dynamics & structure', 'Character & behaviour patterns', 'Your decades & the arc of fortune']
  },
  premium: {
    name: 'Full Reading',
    summary: 'Everything in Standard, plus timing and practical guidance.',
    sections: [
      'Everything in the Standard Reading',
      'Pillar by pillar: childhood, now & next',
      'The next three years',
      'Career, wealth, relationships & health',
      'Strategic directives'
    ]
  },
  consult: {
    name: '7-Day Email Consultation',
    summary: 'Everything in the Full Reading PDF, plus 7 business days of direct 1-on-1 email guidance on your chart.',
    sections: [
      'Full Reading PDF delivered immediately upon purchase',
      '7 business days of private 1-on-1 email Q&A on your chart with Scripting Destiny\'s Lead Analyst, Blake Leung (Mon–Fri; weekends excluded)',
      'Personally audited review & bespoke analysis by Blake Leung within 10 business days (often faster; up to 3–4 weeks in peak seasons)',
      'Your active 7-business-day consultation window begins ONLY after opening analysis is delivered',
      'Focused on your personal natal chart, timing & decisions'
    ]
  },
  annual: {
    name: '2027 Annual BaZi Forecast',
    summary: 'Your personalized 2027 timing playbook — Zero-Jargon Executive Scorecard, one-page 3×4 Action Grid, and all 12 solar months.',
    sections: [
      'Page 2 Zero-Jargon 2027 Executive Scorecard',
      'Page 3 One-Page 3×4 Monthly Action Grid (PUSH / PIVOT / CONSOLIDATE / DEFENSE)',
      '2027 Natal + Luck + Annual Pillar interactions & Life Areas',
      '12 dedicated month-by-month deep dives tailored to your 2027 concerns'
    ]
  },
  bundle_2027: {
    name: '2027 Complete Clarity Bundle',
    summary: 'Both reports at 20% off combined value: your 24-page Full Life Strategy Dossier + your complete 2027 Annual BaZi Forecast.',
    sections: [
      'Complete 24-page Full Life Strategy Dossier (90-year lifecycle & 9 life arenas)',
      'Complete 2027 Annual BaZi Forecast (12-Month Action Grid & monthly playbooks)',
      'Delivered together in one email + saved permanently in your Account Portal'
    ]
  }
};

const VALID_TIERS: ReadonlySet<string> = new Set<PaidTier>([
  'standard',
  'premium',
  'consult',
  'annual',
  'bundle_2027'
]);

export function isPaidTier(value: unknown): value is PaidTier {
  return typeof value === 'string' && VALID_TIERS.has(value);
}

export const FALLBACK_CATALOG_PRODUCTS: CatalogProduct[] = [
  {
    tier: 'standard',
    name: TIER_INFO.standard.name,
    badge: '',
    tagline: 'Core Chart & 10-Year Cycles',
    summary: TIER_INFO.standard.summary,
    description: 'Best for understanding your core wiring, elemental balance, and 10-year luck cycles.',
    sections: TIER_INFO.standard.sections,
    priceCents: 1599,
    compareAtCents: 1999,
    active: true,
    sortOrder: 1
  },
  {
    tier: 'premium',
    name: TIER_INFO.premium.name,
    badge: 'Most Popular',
    tagline: '24-Page Full Life Strategy Dossier',
    summary: TIER_INFO.premium.summary,
    description: 'Best for career pivots, relationship clarity, and 3-year strategic timing.',
    sections: TIER_INFO.premium.sections,
    priceCents: 3999,
    compareAtCents: 4999,
    active: true,
    sortOrder: 2
  },
  {
    tier: 'consult',
    name: TIER_INFO.consult.name,
    badge: '1-on-1 Advisory',
    tagline: 'Full Reading PDF + 7 Business Days Direct Q&A',
    summary: TIER_INFO.consult.summary,
    description: 'Best for major life decisions and direct, unhurried back-and-forth across any timezone.',
    sections: TIER_INFO.consult.sections,
    priceCents: 15900,
    compareAtCents: 19900,
    active: true,
    sortOrder: 3
  },
  {
    tier: 'annual',
    name: TIER_INFO.annual.name,
    badge: '2027 Forecast',
    tagline: 'Year-Ahead Forecast',
    summary: TIER_INFO.annual.summary,
    description:
      'Know exactly when to press the gas, pivot, consolidate, or play defense across every solar month of 2027 — calibrated to your True Solar Time birth chart and your personal 2027 priorities.',
    sections: [
      'Page 2 Zero-Jargon 2027 Executive Scorecard (your 60-second strategy briefing)',
      'Page 3 One-Page 3×4 Monthly Action Grid with vertical element pillars & color-coded timing postures',
      '2027 Natal + Luck + Annual Pillar interactions & 4 Core Life Areas (Career, Relationships, Health, Positioning)',
      '12 dedicated month-by-month deep dives tailored directly to your 2027 concerns & priorities'
    ],
    priceCents: 2997,
    compareAtCents: 3746,
    active: true,
    sortOrder: 4
  },
  {
    tier: 'bundle_2027',
    name: TIER_INFO.bundle_2027.name,
    badge: 'Holiday Bundle · Save 20%',
    tagline: 'Christmas Holiday Bundle · Save 20%',
    summary: TIER_INFO.bundle_2027.summary,
    description:
      'Pair your complete 24-page Full Life Strategy Dossier ($49.99 value) with your personalized 2027 Annual BaZi Forecast ($29.97 value) at 20% off combined pricing — ideal for stepping into 2027 with both the 90-year map and the month-by-month playbook.',
    sections: [
      '24-Page Full Life Strategy Dossier (90-year lifecycle, all 9 life arenas, 5 consequential years & AI prompts)',
      'Complete 2027 Annual BaZi Forecast (Zero-Jargon Executive Scorecard + One-Page 3×4 Monthly Action Grid)',
      'All 12 solar months of 2027 with PUSH / PIVOT / CONSOLIDATE / CAUTION / DEFENSE timing postures',
      'Both PDFs delivered together in one email + saved permanently in your free Customer Account Portal'
    ],
    priceCents: 6396,
    compareAtCents: 7996,
    active: true,
    sortOrder: 5
  }
];

function buildCatalog(currency: string, products: CatalogProduct[], fromLiveApi: boolean): ProductCatalog {
  const sorted = [...products].sort((a, b) => a.sortOrder - b.sortOrder);
  const byTier: Partial<Record<PaidTier, CatalogProduct>> = {};
  for (const product of sorted) {
    byTier[product.tier] = product;
  }
  return {
    currency: currency || 'usd',
    products: sorted,
    byTier,
    fromLiveApi
  };
}

function applySeasonalSaleToFallback(products: CatalogProduct[]): CatalogProduct[] {
  const sale = getActiveSeasonalSale();
  if (!sale) return products;
  return products.map((p) => {
    const fullCents = p.compareAtCents && p.compareAtCents > p.priceCents ? p.compareAtCents : p.priceCents;
    return {
      ...p,
      priceCents: Math.max(50, Math.floor((fullCents * (100 - sale.percent)) / 100)),
      compareAtCents: fullCents,
    };
  });
}

export const FALLBACK_CATALOG: ProductCatalog = buildCatalog(
  'usd',
  applySeasonalSaleToFallback(FALLBACK_CATALOG_PRODUCTS),
  false
);

const INTAKE_KEY = 'sd_intake_id';

export function rememberIntake(intakeId: string) {
  try {
    sessionStorage.setItem(INTAKE_KEY, intakeId);
  } catch {
    /* storage unavailable: the id stays in component state */
  }
}

export function recallIntake(): string | null {
  try {
    return sessionStorage.getItem(INTAKE_KEY);
  } catch {
    return null;
  }
}

// The secret that opens an order: its id alone opens nothing. The server hands it once to the browser that created the order; links we email
// carry their own in #k=, which index.html moves here before any analytics runs. Never put it in a query string, analytics or a log.
const orderKeyName = (intakeId: string) => `sd_order_key:${intakeId}`;

export function rememberOrderKey(intakeId: string, key: unknown) {
  if (typeof key !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(key)) return;
  try {
    sessionStorage.setItem(orderKeyName(intakeId), key);
  } catch {
    /* storage unavailable: the customer can still sign in with an emailed code */
  }
}

/** Headers that prove this visitor may open the order: the key held by this tab, and/or the signed-in customer. */
function orderHeaders(intakeId: string): Record<string, string> {
  let key: string | null = null;
  try {
    key = sessionStorage.getItem(orderKeyName(intakeId));
  } catch {
    /* storage unavailable */
  }
  const session = recallCustomerSession();
  return {
    ...(key ? { 'X-Order-Key': key } : {}),
    ...(session ? { Authorization: `Bearer ${session}` } : {})
  };
}

// A purchase in progress: survives a refresh or closing the modal, so the customer can always get back to their reading
const CHECKOUT_KEY = 'sd_checkout';
export interface PendingCheckout {
  intakeId: string;
  tier: PaidTier | null;
  /** Set once Stripe has sent the customer back with checkout=success */
  returned: boolean;
}
export function rememberCheckout(c: PendingCheckout) {
  try {
    sessionStorage.setItem(CHECKOUT_KEY, JSON.stringify(c));
  } catch {
    /* storage unavailable */
  }
}
export function recallCheckout(): PendingCheckout | null {
  try {
    const c = JSON.parse(sessionStorage.getItem(CHECKOUT_KEY) || 'null');
    if (c && typeof c.intakeId === 'string' && c.intakeId) {
      return {
        intakeId: c.intakeId,
        tier:
          c.tier === 'standard' ||
          c.tier === 'premium' ||
          c.tier === 'consult' ||
          c.tier === 'annual' ||
          c.tier === 'bundle_2027'
            ? c.tier
            : null,
        returned: c.returned === true
      };
    }
  } catch {
    /* malformed: ignore */
  }
  return null;
}
export function clearCheckout() {
  try {
    sessionStorage.removeItem(CHECKOUT_KEY);
  } catch {
    /* storage unavailable */
  }
}

// The one-time discount, kept per intake so it is still shown after a Stripe cancel or a page reload
const discountKey = (intakeId: string) => `sd_discount:${intakeId}`;
export function rememberDiscount(intakeId: string, d: Discount) {
  try {
    sessionStorage.setItem(discountKey(intakeId), JSON.stringify(d));
  } catch {
    /* storage unavailable */
  }
}
export function recallDiscount(intakeId: string): Discount | null {
  try {
    const d = JSON.parse(sessionStorage.getItem(discountKey(intakeId)) || 'null');
    if (d && typeof d.code === 'string' && typeof d.percent === 'number' && typeof d.expiresAt === 'string') return d;
  } catch {
    /* malformed: ignore */
  }
  return null;
}

async function readError(res: Response, fallback: string): Promise<OrderError> {
  let message = fallback;
  let code: string | undefined;
  try {
    const data = await res.json();
    if (data?.error) message = data.error;
    if (typeof data?.code === 'string') code = data.code;
  } catch {
    /* non-JSON body */
  }
  return new OrderError(message, res.status, code);
}

let catalogPromise: Promise<ProductCatalog> | null = null;
/**
 * Fetches the live Firestore Product CMS catalog from https://app.scriptingdestiny.com/api/orders/catalog.
 * Falls back gracefully to hardcoded copy & prices if the network request fails (and retries on next call).
 */
export function getCatalog(): Promise<ProductCatalog> {
  catalogPromise ??= fetch('https://app.scriptingdestiny.com/api/orders/catalog')
    .then(async (r) => {
      if (!r.ok) throw new Error('catalog unavailable');
      const d = await r.json();
      if (!Array.isArray(d?.products)) throw new Error('invalid catalog payload');
      const currency = typeof d?.currency === 'string' && d.currency ? d.currency : 'usd';
      const parsed: CatalogProduct[] = [];
      for (const raw of d.products) {
        if (!raw || !isPaidTier(raw.tier)) continue;
        if (raw.active === false) continue;
        const fallback = FALLBACK_CATALOG.byTier[raw.tier]!;
        const priceCents =
          typeof raw.priceCents === 'number' && Number.isFinite(raw.priceCents)
            ? raw.priceCents
            : fallback.priceCents;
        const compareAtCents =
          typeof raw.compareAtCents === 'number' && Number.isFinite(raw.compareAtCents)
            ? raw.compareAtCents
            : null;
        const sections = Array.isArray(raw.sections)
          ? raw.sections.filter((s: unknown): s is string => typeof s === 'string' && s.trim().length > 0)
          : fallback.sections;
        parsed.push({
          tier: raw.tier,
          name: typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim() : fallback.name,
          badge: typeof raw.badge === 'string' ? raw.badge.trim() : '',
          tagline: typeof raw.tagline === 'string' ? raw.tagline.trim() : '',
          summary: typeof raw.summary === 'string' ? raw.summary.trim() : fallback.summary,
          description: typeof raw.description === 'string' ? raw.description.trim() : '',
          sections,
          priceCents,
          compareAtCents,
          active: true,
          sortOrder:
            typeof raw.sortOrder === 'number' && Number.isFinite(raw.sortOrder)
              ? raw.sortOrder
              : fallback.sortOrder
        });
      }
      return buildCatalog(currency, parsed, true);
    })
    .catch(() => {
      catalogPromise = null;
      return FALLBACK_CATALOG;
    });
  return catalogPromise;
}

export function resetCatalogCache(): void {
  catalogPromise = null;
  pricesPromise = null;
}

/**
 * Validates an optional discount / promo code against the live backend for a specific tier.
 */
export async function validatePromoCode(opts: {
  code: string;
  tier: PaidTier;
  intakeId?: string | null | undefined;
}): Promise<PromoValidationResult> {
  const trimmed = opts.code.trim();
  if (!trimmed) {
    return { valid: false, error: 'Please enter a discount code.' };
  }
  try {
    const res = await fetch('https://app.scriptingdestiny.com/api/orders/validate-promo', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(opts.intakeId ? orderHeaders(opts.intakeId) : {}) },
      body: JSON.stringify({
        code: trimmed,
        tier: opts.tier,
        ...(opts.intakeId ? { intakeId: opts.intakeId } : {})
      })
    });
    const data = await res.json().catch(() => null);
    if (res.ok && data?.valid === true) {
      return {
        valid: true,
        code: typeof data.code === 'string' && data.code ? data.code : trimmed.toUpperCase(),
        label: typeof data.label === 'string' ? data.label : '',
        listCents: typeof data.listCents === 'number' ? data.listCents : 0,
        discountCents: typeof data.discountCents === 'number' ? data.discountCents : 0,
        finalCents: typeof data.finalCents === 'number' ? data.finalCents : 0,
        currency: typeof data.currency === 'string' && data.currency ? data.currency : 'usd'
      };
    }
    return {
      valid: false,
      error:
        typeof data?.error === 'string' && data.error.trim()
          ? data.error.trim()
          : 'This discount code is not valid for the selected reading.'
    };
  } catch {
    return {
      valid: false,
      error: 'Unable to validate discount code right now. Please try again.'
    };
  }
}

let pricesPromise: Promise<Prices | null> | null = null;
/** Derives prices from the live CMS catalog (with fallback to /api/orders/prices and hardcoded defaults). */
export function getPrices(): Promise<Prices | null> {
  pricesPromise ??= getCatalog()
    .then(async (catalog) => {
      if (catalog.fromLiveApi) {
        return {
          currency: catalog.currency,
          standard: catalog.byTier.standard?.priceCents ?? FALLBACK_CATALOG.byTier.standard!.priceCents,
          premium: catalog.byTier.premium?.priceCents ?? FALLBACK_CATALOG.byTier.premium!.priceCents,
          consult: catalog.byTier.consult?.priceCents ?? FALLBACK_CATALOG.byTier.consult!.priceCents,
          annual: catalog.byTier.annual?.priceCents ?? FALLBACK_CATALOG.byTier.annual!.priceCents,
          bundle_2027: catalog.byTier.bundle_2027?.priceCents ?? FALLBACK_CATALOG.byTier.bundle_2027!.priceCents
        };
      }
      const r = await fetch('https://app.scriptingdestiny.com/api/orders/prices');
      const d = r.ok ? await r.json() : null;
      if (typeof d?.standard === 'number' && typeof d?.premium === 'number' && typeof d?.currency === 'string') {
        return {
          currency: d.currency,
          standard: d.standard,
          premium: d.premium,
          consult: typeof d?.consult === 'number' ? d.consult : 15900,
          annual: typeof d?.annual === 'number' ? d.annual : 2997,
          bundle_2027: typeof d?.bundle_2027 === 'number' ? d.bundle_2027 : 6396
        };
      }
      throw new Error('prices unavailable');
    })
    .catch(() => {
      pricesPromise = null;
      return null;
    });
  return pricesPromise;
}

export interface OrdersConfig {
  /** null: no captcha configured, render no widget */
  turnstileSiteKey: string | null;
  /** false until Stripe, its webhook secret and the public URL are all set: don't offer to buy */
  checkoutEnabled: boolean;
}
let configPromise: Promise<OrdersConfig> | null = null;
/** Public funnel config. */
export function getOrdersConfig(): Promise<OrdersConfig> {
  configPromise ??= fetch('https://app.scriptingdestiny.com/api/orders/config')
    .then(async (r) => {
      if (!r.ok) throw new Error('config unavailable');
      const d = await r.json();
      return {
        turnstileSiteKey: typeof d?.turnstileSiteKey === 'string' && d.turnstileSiteKey ? d.turnstileSiteKey : null,
        // Older servers don't send it: assume enabled (checkout then answers 503 "coming soon" if not)
        checkoutEnabled: d?.checkoutEnabled !== false
      };
    })
    .catch(() => {
      // Retry next time; meanwhile assume no captcha (the server rejects with captcha_failed if one is required)
      configPromise = null;
      return { turnstileSiteKey: null, checkoutEnabled: true };
    });
  return configPromise;
}

export function formatMoney(cents: number, currency: string): string {
  const code = (currency || 'USD').toUpperCase();
  try {
    const formatted = new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: code,
      currencyDisplay: 'symbol'
    }).format(cents / 100);
    return `${formatted} ${code}`;
  } catch {
    return `$${(cents / 100).toFixed(2)} ${code}`;
  }
}

/** Display only: the server applies the discount to the real charge. */
export function discountedCents(cents: number, percent: number): number {
  return Math.round((cents * (100 - percent)) / 100);
}

export async function requestFreeReport(
  details: ReportDetails,
  email: string,
  marketingConsent: boolean,
  turnstileToken?: string | null
): Promise<{ intakeId: string; downloadUrl: string; emailed: boolean }> {
  const res = await fetch('https://app.scriptingdestiny.com/api/orders/free', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      ...details,
      birthTime: details.unknownBirthTime ? undefined : details.birthTime,
      unknownBirthTime: Boolean(details.unknownBirthTime),
      email: email.trim(),
      marketingConsent,
      ...(turnstileToken ? { turnstileToken } : {})
    })
  });
  if (!res.ok) throw await readError(res, 'Your free report could not be created. Please try again.');
  const data = await res.json();
  rememberIntake(data.intakeId);
  rememberOrderKey(data.intakeId, data.accessKey);
  return data;
}

export async function declineOffer(intakeId: string): Promise<Discount> {
  const res = await fetch(`https://app.scriptingdestiny.com/api/orders/${encodeURIComponent(intakeId)}/decline-offer`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...orderHeaders(intakeId) },
    body: '{}'
  });
  if (!res.ok) throw await readError(res, 'The offer could not be loaded. Please try again.');
  return res.json();
}

export async function startCheckout(
  intakeId: string,
  tier: PaidTier,
  discountCode?: string,
  opts?: { returnTo?: 'app' | 'shop'; language?: 'en' | 'zh'; metaEventId?: string }
): Promise<string> {
  let res: Response;
  const metaIds = getMetaBrowserIds();
  const metaAttribution = metaIds || opts?.metaEventId
    ? { ...(metaIds || {}), ...(opts?.metaEventId ? { eventId: opts.metaEventId } : {}) }
    : undefined;
  try {
    res = await fetch(`https://app.scriptingdestiny.com/api/orders/${encodeURIComponent(intakeId)}/checkout`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...orderHeaders(intakeId) },
      body: JSON.stringify({
        tier,
        ...(discountCode ? { discountCode } : {}),
        ...(opts?.returnTo ? { returnTo: opts.returnTo } : {}),
        ...(opts?.language ? { language: opts.language } : {}),
        ...(metaAttribution ? { metaAttribution } : {}),
      })
    });
  } catch (err: any) {
    throw new OrderError(
      'Unable to connect to the checkout server. Please make sure the local server is running, or check your internet connection.',
      0
    );
  }
  if (res.status === 503) throw new OrderError('Checkout is coming soon. Your free report is still yours to keep.', 503);
  if (res.status === 502) throw new OrderError('The payment page could not be opened just now. Please try again in a moment.', 502);
  if (!res.ok) throw await readError(res, 'The payment page could not be opened. Please try again.');
  const data = await res.json();
  if (!data?.url) throw new OrderError('The payment page could not be opened. Please try again.', 502);
  rememberCheckout({ intakeId, tier, returned: false });
  return data.url;
}

export async function startDirectCheckout(
  details: ReportDetails,
  email: string,
  marketingConsent: boolean,
  tier: PaidTier,
  opts?: { discountCode?: string; returnTo?: 'app' | 'shop'; gift?: GiftCheckoutPayload; metaEventId?: string }
): Promise<{ url: string; intakeId: string }> {
  let res: Response;
  const metaIds = getMetaBrowserIds();
  const metaAttribution = metaIds || opts?.metaEventId
    ? { ...(metaIds || {}), ...(opts?.metaEventId ? { eventId: opts.metaEventId } : {}) }
    : undefined;
  try {
    res = await fetch('https://app.scriptingdestiny.com/api/orders/direct-checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...details,
        birthTime: details.unknownBirthTime ? undefined : details.birthTime,
        unknownBirthTime: Boolean(details.unknownBirthTime),
        email: email.trim(),
        marketingConsent: opts?.gift ? false : marketingConsent,
        tier,
        ...(opts?.gift ? { gift: opts.gift } : {}),
        ...(opts?.discountCode ? { discountCode: opts.discountCode } : {}),
        ...(metaAttribution ? { metaAttribution } : {}),
        returnTo: opts?.returnTo ?? 'shop'
      })
    });
  } catch (err: any) {
    throw new OrderError(
      'Unable to connect to the checkout server. Please make sure the local server is running, or check your internet connection.',
      0
    );
  }
  if (res.status === 503) throw new OrderError('Checkout is coming soon. Please check back shortly.', 503);
  if (res.status === 502) throw new OrderError('The payment page could not be opened just now. Please try again in a moment.', 502);
  if (!res.ok) throw await readError(res, 'The payment page could not be opened. Please try again.');
  const data = await res.json();
  if (!data?.url || !data?.intakeId) throw new OrderError('The payment page could not be opened. Please try again.', 502);
  rememberIntake(data.intakeId);
  rememberOrderKey(data.intakeId, data.accessKey);
  rememberCheckout({ intakeId: data.intakeId, tier, returned: false });
  return { url: data.url, intakeId: data.intakeId };
}

export interface OrderInfo {
  tier: PaidTier;
  status: OrderStatus;
  createdAt?: string;
  /** True once the paid reading was emailed */
  emailSent?: boolean;
  downloadToken?: string;
}

export interface CustomerLoyalty {
  isReturning: boolean;
  paidOrderCount: number;
  ownedTiersAllCharts: string[];
  loyaltyDiscountCents: number;
  hasAccount?: boolean;
  hasPassword?: boolean;
}

export interface IntakeDetails {
  intakeId: string;
  email: string;
  input: ReportDetails;
  orders: OrderInfo[];
  ownedTiers: PaidTier[];
  upgradeCreditCents?: number;
  customer?: CustomerLoyalty;
  discount: Discount | null;
}

/** Loads a returning customer's stored birth details. null when this visitor may not open the order (or there is no such order). */
export async function getIntakeDetails(intakeId: string): Promise<IntakeDetails | null> {
  const res = await fetch(`https://app.scriptingdestiny.com/api/orders/${encodeURIComponent(intakeId)}/details`, {
    headers: orderHeaders(intakeId)
  });
  if (res.status === 404) return null;
  if (!res.ok) throw await readError(res, 'Could not load your saved chart details.');
  const data = await res.json();
  if (!data?.intakeId || !data?.input) return null;
  return {
    intakeId: data.intakeId,
    email: String(data.email || ''),
    input: data.input,
    orders: Array.isArray(data.orders) ? data.orders : [],
    ownedTiers: Array.isArray(data.ownedTiers) ? data.ownedTiers.filter(isPaidTier) : [],
    upgradeCreditCents: typeof data.upgradeCreditCents === 'number' ? data.upgradeCreditCents : 0,
    customer: data.customer && typeof data.customer.isReturning === 'boolean' ? data.customer : undefined,
    discount: data.discount && typeof data.discount.code === 'string' ? data.discount : null
  };
}

/**
 * Reads ?intake=<32-hex> from an email magic link (when not returning from Stripe checkout),
 * saves it to sessionStorage, and strips it from the URL so the token isn't left in history.
 */
export function consumeShopIntakeParam(): string | null {
  if (typeof window === 'undefined') return null;
  const url = new URL(window.location.href);
  if (url.searchParams.has('checkout')) return null;
  const intakeId = url.searchParams.get('intake');
  if (!intakeId || !/^[0-9a-f]{32}$/i.test(intakeId)) return null;
  rememberIntake(intakeId);
  url.searchParams.delete('intake');
  window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash);
  return intakeId;
}

/** Orders on an intake plus the tiers already bought (not refunded), which can't be bought again. */
export async function getOrderSummary(intakeId: string): Promise<{ orders: OrderInfo[]; ownedTiers: PaidTier[] }> {
  const res = await fetch(`https://app.scriptingdestiny.com/api/orders/${encodeURIComponent(intakeId)}/status`, {
    headers: orderHeaders(intakeId)
  });
  if (!res.ok) throw await readError(res, 'Could not check your order.');
  const data = await res.json();
  const orders: OrderInfo[] = Array.isArray(data?.orders) ? data.orders : [];
  const ownedTiers: PaidTier[] = Array.isArray(data?.ownedTiers) ? data.ownedTiers.filter(isPaidTier) : [];
  return { orders, ownedTiers };
}

export async function getOrderStatus(intakeId: string): Promise<OrderInfo[]> {
  return (await getOrderSummary(intakeId)).orders;
}

export const freePdfUrl = (intakeId: string, token?: string) =>
  `https://app.scriptingdestiny.com/api/orders/${encodeURIComponent(intakeId)}/free.pdf${token ? `?token=${encodeURIComponent(token)}` : ''}`;
export const paidPdfUrl = (intakeId: string, tier?: PaidTier, token?: string) => {
  const q = new URLSearchParams();
  if (tier) q.set('tier', tier);
  if (token) q.set('token', token);
  const qs = q.toString();
  return `https://app.scriptingdestiny.com/api/orders/${encodeURIComponent(intakeId)}/report.pdf${qs ? `?${qs}` : ''}`;
};

/** Where an owned report is downloaded: directly when this visitor holds its download token, otherwise after signing in. */
export function ownedReportHref(details: IntakeDetails, tier: PaidTier): string {
  const token = details.orders.find((o) => o.tier === tier && o.downloadToken)?.downloadToken;
  return token ? paidPdfUrl(details.intakeId, tier, token) : `/account?intake=${encodeURIComponent(details.intakeId)}`;
}

// ---------- Customer Account Portal API ----------
const ACCOUNT_SESSION_KEY = 'sd_customer_session';

export function rememberCustomerSession(token: string) {
  try {
    localStorage.setItem(ACCOUNT_SESSION_KEY, token);
  } catch {
    /* ignore */
  }
}

export function recallCustomerSession(): string | null {
  try {
    return localStorage.getItem(ACCOUNT_SESSION_KEY);
  } catch {
    return null;
  }
}

export function clearCustomerSession() {
  try {
    localStorage.removeItem(ACCOUNT_SESSION_KEY);
  } catch {
    /* ignore */
  }
}

export interface CustomerPortalData {
  email: string;
  name: string;
  hasAccount: boolean;
  hasPassword: boolean;
  banned: boolean;
  loyalty: CustomerLoyalty;
  latestIntakeId: string | null;
  savedChart: ReportDetails | null;
  reports: Array<{
    kind: 'free' | 'paid';
    id: string;
    orderKey?: string;
    tier: 'free' | PaidTier;
    name?: string;
    createdAt: string;
    downloadPath: string;
  }>;
  orders: Array<{
    key: string;
    intakeId: string;
    tier: PaidTier;
    status: OrderStatus;
    amountCents?: number;
    currency: string;
    createdAt: string;
  }>;
}

export async function requestAccountCode(email: string, intakeId?: string): Promise<{ sent: boolean; email: string }> {
  const res = await fetch('https://app.scriptingdestiny.com/api/account/request-code', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, ...(intakeId ? { intakeId } : {}) }),
  });
  if (!res.ok) throw await readError(res, 'Could not send verification code.');
  return res.json();
}

export async function verifyAccountCode(
  email: string,
  code: string,
  intakeId?: string,
  marketingConsent?: boolean,
): Promise<{ token: string; email: string; hasPassword: boolean }> {
  const res = await fetch('https://app.scriptingdestiny.com/api/account/verify-code', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email,
      code,
      ...(intakeId ? { intakeId } : {}),
      ...(marketingConsent ? { marketingConsent: true } : {}),
    }),
  });
  if (!res.ok) throw await readError(res, 'Invalid or expired verification code.');
  const data = await res.json();
  rememberCustomerSession(data.token);
  return data;
}

export async function loginCustomerPassword(
  email: string,
  password: string,
): Promise<{ token: string; email: string; hasPassword: boolean }> {
  const res = await fetch('https://app.scriptingdestiny.com/api/account/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  if (!res.ok) throw await readError(res, 'Invalid email or password.');
  const data = await res.json();
  rememberCustomerSession(data.token);
  return data;
}

/**
 * Setting a password also takes proof that it is really the owner: the current password, or a code just emailed to them.
 * It signs out every other device; the new session for this one is remembered and returned.
 */
export async function setCustomerPassword(
  token: string,
  password: string,
  proof: { currentPassword: string } | { code: string },
): Promise<{ ok: boolean; hasPassword: boolean; token?: string }> {
  const res = await fetch('https://app.scriptingdestiny.com/api/account/set-password', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ password, ...proof }),
  });
  if (!res.ok) throw await readError(res, 'Could not update password.');
  const data = await res.json();
  if (data.token) rememberCustomerSession(data.token);
  return data;
}

export async function getCustomerPortal(token: string): Promise<CustomerPortalData> {
  const res = await fetch('https://app.scriptingdestiny.com/api/account/me', {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw await readError(res, 'Session expired. Please sign in again.');
  return res.json();
}

export interface GiftVoucherSummary {
  token: string;
  tier: PaidTier;
  productName: string;
  senderName: string;
  recipientName: string;
  recipientEmail: string;
  message?: string;
  theme: 'christmas' | 'classic';
  redeemed: boolean;
  redeemedAt: string | null;
}

export async function getGiftVoucher(token: string): Promise<GiftVoucherSummary> {
  const res = await fetch(`https://app.scriptingdestiny.com/api/gifts/${encodeURIComponent(token.trim())}`, {
    method: 'GET',
    headers: { Accept: 'application/json' },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new OrderError(data?.error || 'Could not load gift details.', res.status);
  return data as GiftVoucherSummary;
}

export async function redeemGiftVoucher(
  token: string,
  details: ReportDetails,
  email: string,
  marketingConsent = false,
): Promise<{ intakeId: string; tier: PaidTier; productName: string; email: string }> {
  const res = await fetch(
    `https://app.scriptingdestiny.com/api/gifts/${encodeURIComponent(token.trim())}/redeem`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ ...details, email, marketingConsent }),
    },
  );
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new OrderError(data?.error || 'Could not claim this gift.', res.status);
  return data;
}

/**
 * A download link for one report, good for about a minute. The session itself must never be put in a URL: it would stay in the browser
 * history and in server logs.
 */
export async function accountReportDownloadUrl(downloadPath: string, token: string): Promise<string> {
  const base = 'https://app.scriptingdestiny.com';
  const res = await fetch(base + downloadPath, { method: 'POST', headers: { Authorization: `Bearer ${token}` } });
  if (res.status === 404) {
    // TEMPORARY: the app does not offer such links yet. Remove this once it does.
    return `${base}${downloadPath}${downloadPath.includes('?') ? '&' : '?'}session=${encodeURIComponent(token)}`;
  }
  if (!res.ok) throw await readError(res, 'The download could not be started. Please try again.');
  return base + (await res.json()).url;
}

/**
 * Reads ?checkout=success|cancelled&intake=<id> left by Stripe's redirect, keeps the id in sessionStorage,
 * and strips both params from the address bar so the token isn't left in history or shared links.
 */
export type CheckoutOutcome = 'success' | 'cancelled' | 'resume';

/**
 * What to show on load: Stripe's return (success/cancelled), or 'resume' when the customer left for Stripe and came
 * back some other way (Back button, reopened tab) so we don't know yet whether they paid.
 */
export function consumeCheckoutReturn(): { outcome: CheckoutOutcome; intakeId: string } | null {
  if (typeof window === 'undefined') return null;
  const url = new URL(window.location.href);
  const outcome = url.searchParams.get('checkout');
  const intakeId = url.searchParams.get('intake');
  if ((outcome !== 'success' && outcome !== 'cancelled') || !intakeId) {
    // No Stripe params: reopen a paid purchase the customer hasn't collected yet (page refreshed, modal closed)
    const pending = recallCheckout();
    if (!pending) return null;
    return { outcome: pending.returned ? 'success' : 'resume', intakeId: pending.intakeId };
  }
  rememberIntake(intakeId);
  if (outcome === 'success') {
    const prev = recallCheckout();
    rememberCheckout({ intakeId, tier: prev?.intakeId === intakeId ? prev.tier : null, returned: true });
  } else clearCheckout();
  url.searchParams.delete('checkout');
  url.searchParams.delete('intake');
  window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash);
  return { outcome, intakeId };
}
