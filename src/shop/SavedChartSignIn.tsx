import { recallCustomerSession } from './orders';

/** Shown when a link names a saved chart this browser cannot open: older emails, links inside PDFs, or another device. */
export function SavedChartSignIn({ intakeId }: { intakeId: string }) {
  if (recallCustomerSession()) return null; // signed in already, so signing in again would not help
  return (
    <div className="rounded-sm border border-brand-gold/40 bg-brand-gold/10 px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div>
        <div className="text-sm font-semibold text-text-main">Been here before? Your saved chart is waiting</div>
        <p className="text-xs text-text-dim mt-0.5">
          To protect your birth details, sign in with a code sent to your email. Your saved chart and any upgrade credit will then load automatically.
        </p>
      </div>
      <a
        href={`/account?intake=${encodeURIComponent(intakeId)}`}
        className="text-xs font-semibold text-brand-gold hover:underline shrink-0"
      >
        Sign in to continue →
      </a>
    </div>
  );
}
