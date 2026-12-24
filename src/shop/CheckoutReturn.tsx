import React, { useEffect, useState } from 'react';
import { Download, Loader2, MailCheck, Clock, X } from 'lucide-react';
import {
  clearCheckout,
  getOrderStatus,
  getPrices,
  paidPdfUrl,
  recallCheckout,
  rememberCheckout,
  type CheckoutOutcome,
  type PaidTier,
  TIER_INFO
} from './orders';
import { trackPurchase } from '@/lib/analytics';

const FALLBACK_TIER_USD: Record<PaidTier, number> = {
  standard: 15.99,
  premium: 39.99,
  consult: 159,
  annual: 29.97,
  bundle_2027: 63.96
};

interface CheckoutReturnProps {
  outcome: CheckoutOutcome;
  intakeId: string;
  onClose: () => void;
}

const POLL_MS = 4000;
const WAIT_FOR_ORDER_MS = 60_000;
const SLOW_POLL_MS = 30_000;

type View =
  | { kind: 'waiting' }
  | { kind: 'generating'; tier: PaidTier }
  | { kind: 'ready'; tier: PaidTier; emailSent: boolean; downloadToken?: string }
  | { kind: 'delayed' }
  | { kind: 'refunded' }
  | { kind: 'no-order' }
  | { kind: 'not-found' };

function ModalShell({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="w-full max-w-lg rounded-sm border border-border-main bg-bg-panel p-6 shadow-2xl space-y-4">
        <div className="flex items-center justify-between gap-4 border-b border-border-main pb-3">
          <h2 className="font-display text-xl text-text-main font-normal m-0">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1.5 rounded-xs text-text-dim hover:text-text-main hover:bg-bg-dark transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function CheckoutReturn({ outcome, intakeId, onClose }: CheckoutReturnProps) {
  // 'resume' (e.g. hitting Browser Back from Stripe): verify with the backend whether a payment actually went through
  // before showing either order status or checkout cancelled.
  const [mode, setMode] = useState<'checking' | 'cancelled' | 'poll'>(
    outcome === 'cancelled' ? 'cancelled' : outcome === 'success' ? 'poll' : 'checking'
  );
  const [view, setView] = useState<View>({ kind: 'waiting' });

  useEffect(() => {
    if (outcome === 'cancelled') {
      clearCheckout();
      return;
    }
    if (outcome === 'success') {
      const prev = recallCheckout();
      rememberCheckout({ intakeId, tier: prev?.intakeId === intakeId ? prev.tier : null, returned: true });
    }
  }, [outcome, intakeId]);

  useEffect(() => {
    if (mode !== 'checking') return;
    let alive = true;
    getOrderStatus(intakeId)
      .then((orders) => {
        if (!alive) return;
        const pending = recallCheckout();
        const activeOrders = orders.filter((o) => o.status === 'paid' || o.status === 'generating' || o.status === 'ready');
        const paid = pending?.tier ? activeOrders.some((o) => o.tier === pending.tier) : activeOrders.length > 0;
        if (paid) {
          rememberCheckout({ intakeId, tier: pending?.tier ?? null, returned: true });
          setMode('poll');
        } else {
          clearCheckout();
          setMode('cancelled');
        }
      })
      .catch(() => {
        if (!alive) return;
        clearCheckout();
        setMode('cancelled');
      });
    return () => {
      alive = false;
    };
  }, [mode, intakeId]);

  useEffect(() => {
    if (mode !== 'poll') return;
    let alive = true;
    const started = Date.now();
    let timer: ReturnType<typeof setTimeout> | undefined;

    const pending = recallCheckout();
    const bought = pending?.intakeId === intakeId ? pending.tier : null;

    const tick = async () => {
      try {
        const orders = await getOrderStatus(intakeId);
        if (!alive) return;
        const relevant = bought ? orders.filter((o) => o.tier === bought) : orders;
        const byStatus = (st: string) =>
          relevant.find((o) => o.status === st && o.tier === 'consult') ||
          relevant.find((o) => o.status === st && o.tier === 'premium') ||
          relevant.find((o) => o.status === st);

        const ready = byStatus('ready');
        const working = byStatus('generating') || byStatus('paid');
        const confirmed = ready || working;

        if (confirmed) {
          const tier = confirmed.tier as PaidTier;
          void getPrices()
            .then((p) => {
              const cents = p?.[tier];
              trackPurchase({
                orderKey: `${intakeId}:${tier}`,
                tier,
                tierName: TIER_INFO[tier].name,
                value: typeof cents === 'number' ? Number((cents / 100).toFixed(2)) : FALLBACK_TIER_USD[tier],
                currency: p?.currency || 'USD'
              });
            })
            .catch(() => {
              trackPurchase({
                orderKey: `${intakeId}:${tier}`,
                tier,
                tierName: TIER_INFO[tier].name,
                value: FALLBACK_TIER_USD[tier],
                currency: 'USD'
              });
            });
        }

        if (ready) {
          clearCheckout();
          setView({ kind: 'ready', tier: ready.tier, emailSent: Boolean(ready.emailSent), downloadToken: ready.downloadToken });
          return;
        }
        if (working) {
          setView({ kind: 'generating', tier: working.tier });
        } else if (byStatus('failed')) {
          clearCheckout();
          setView({ kind: 'delayed' });
          return;
        } else if (byStatus('refunded')) {
          clearCheckout();
          setView({ kind: 'refunded' });
          return;
        } else if (Date.now() - started > WAIT_FOR_ORDER_MS) {
          setView({ kind: 'no-order' });
          timer = setTimeout(tick, SLOW_POLL_MS);
          return;
        }
      } catch (err: any) {
        if (!alive) return;
        if (err?.status === 404) {
          clearCheckout();
          setView({ kind: 'not-found' });
          return;
        }
        /* transient network blip — keep polling */
      }
      if (alive) timer = setTimeout(tick, POLL_MS);
    };

    tick();
    return () => {
      alive = false;
      if (timer) clearTimeout(timer);
    };
  }, [mode, intakeId]);

  const close = () => {
    const pending = recallCheckout();
    if (
      pending?.intakeId === intakeId &&
      (mode === 'cancelled' || view.kind === 'ready' || view.kind === 'refunded' || view.kind === 'not-found' || view.kind === 'no-order')
    ) {
      clearCheckout();
    }
    onClose();
  };

  if (mode === 'checking') {
    return (
      <ModalShell title="Checking order status" onClose={close}>
        <p className="flex items-center gap-2 text-sm text-text-dim" aria-live="polite">
          <Loader2 className="w-4 h-4 animate-spin text-brand-gold" aria-hidden="true" />
          Checking whether your payment went through…
        </p>
      </ModalShell>
    );
  }

  if (mode === 'cancelled') {
    return (
      <ModalShell title="Checkout cancelled" onClose={close}>
        <p className="text-sm text-text-dim leading-relaxed">
          No payment was taken. Your selected tier and birth details are still right here whenever you&apos;re ready.
        </p>
        <div className="pt-2">
          <button
            type="button"
            onClick={close}
            className="min-h-[44px] px-5 rounded-sm bg-brand-gold text-bg-dark font-semibold text-sm hover:brightness-105 cursor-pointer"
          >
            Return to Shop
          </button>
        </div>
      </ModalShell>
    );
  }

  const busy = view.kind === 'waiting' || view.kind === 'generating';
  const modalTitle =
    view.kind === 'ready'
      ? 'Your reading is ready'
      : view.kind === 'generating'
        ? 'Thank you for your order'
        : view.kind === 'waiting'
          ? 'Confirming your payment'
          : 'Order status';

  return (
    <ModalShell title={modalTitle} onClose={close}>
      <div className="space-y-4 text-sm" aria-live="polite">
        {busy && (
          <div className="flex items-start gap-3">
            <Loader2 className="w-5 h-5 animate-spin text-brand-gold shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-1">
              <p className="text-text-main font-medium">
                {view.kind === 'generating' ? `Writing your ${TIER_INFO[view.tier].name}…` : 'Confirming your payment…'}
              </p>
              <p className="text-text-dim">
                This usually takes a couple of minutes. You can keep this window open, or come back to this page later; we&apos;ll also email the PDF to you.
              </p>
            </div>
          </div>
        )}
        {view.kind === 'ready' && (
          <div className="space-y-3">
            <p className="flex items-start gap-2 text-text-main">
              <MailCheck className="w-5 h-5 text-wood-yang shrink-0" aria-hidden="true" />
              <span>
                {view.tier === 'consult'
                  ? `Your Full Reading PDF is ready ${view.downloadToken ? 'below' : 'in your email'}, and we have emailed you a separate welcome guide explaining how to start your 7-Day Private Email Consultation (7 business days, Mon–Fri).`
                  : `Your ${TIER_INFO[view.tier].name} is ready. ${view.emailSent ? 'A copy has been emailed to you.' : "We'll also email you a copy."}`}
              </span>
            </p>
            {/* No token when the customer came through an emailed link: that opens the chart, not the report, which is in their inbox */}
            {view.downloadToken && <a
              href={paidPdfUrl(intakeId, view.tier, view.downloadToken)}
              className="inline-flex items-center gap-2 min-h-[48px] px-5 rounded-sm bg-brand-gold text-bg-dark font-semibold hover:brightness-105"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              Download your {view.tier === 'consult' ? 'included Full Reading (PDF)' : 'reading (PDF)'}
            </a>}
          </div>
        )}
        {view.kind === 'delayed' && (
          <p className="flex items-start gap-2 text-text-main">
            <Clock className="w-5 h-5 text-brand-gold shrink-0" aria-hidden="true" />
            Your reading is taking longer than usual. We&apos;re on it, and it will arrive in your inbox as soon as it&apos;s done.
          </p>
        )}
        {view.kind === 'refunded' && <p className="text-text-main">This order was refunded, so the reading is no longer available.</p>}
        {view.kind === 'no-order' && (
          <p className="text-text-main">
            We haven&apos;t received the payment confirmation yet. If you were charged, your reading will be emailed to you shortly.
          </p>
        )}
        {view.kind === 'not-found' && (
          <p className="text-text-main">
            We can&apos;t show this order in this browser. If you were charged, your reading is on its way to your email. You can also{' '}
            <a href={`/account?intake=${encodeURIComponent(intakeId)}`} className="text-brand-gold underline">
              sign in to your account
            </a>{' '}
            to download it.
          </p>
        )}
      </div>
    </ModalShell>
  );
}
