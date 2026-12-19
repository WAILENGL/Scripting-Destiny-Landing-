import React from "react";
import { Check, Loader2, Tag, X } from "lucide-react";
import { formatMoney, type PromoValidationSuccess } from "./orders";

export interface PromoCodeBoxProps {
  codeInput: string;
  onCodeInputChange: (value: string) => void;
  appliedPromo: PromoValidationSuccess | null;
  promoError: string | null;
  validating: boolean;
  onApply: () => void;
  onRemove: () => void;
  disabled?: boolean;
  inputId?: string;
}

/**
 * Clean, optional Discount Code input + applied confirmation state for /shop checkout confirmation sections.
 * Handles Enter key without submitting the enclosing checkout form.
 */
export function PromoCodeBox({
  codeInput,
  onCodeInputChange,
  appliedPromo,
  promoError,
  validating,
  onApply,
  onRemove,
  disabled = false,
  inputId = "shop-promo-code",
}: PromoCodeBoxProps) {
  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      e.stopPropagation();
      if (!validating && !disabled && codeInput.trim()) {
        onApply();
      }
    }
  };

  return (
    <div className="rounded-xs border border-border-main/80 bg-bg-dark/60 p-3.5 sm:p-4 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <label
          htmlFor={inputId}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-text-ash"
        >
          <Tag className="w-3.5 h-3.5 text-brand-gold shrink-0" aria-hidden="true" />
          <span>
            Discount Code <span className="text-text-dim font-normal">(Optional)</span>
          </span>
        </label>
        {validating && appliedPromo && (
          <span className="inline-flex items-center gap-1 text-[11px] text-text-dim">
            <Loader2 className="w-3 h-3 animate-spin text-brand-gold" aria-hidden="true" />
            Checking code…
          </span>
        )}
      </div>

      {appliedPromo ? (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 rounded-xs border border-emerald-500/40 bg-emerald-950/35 px-3 py-2.5">
          <div className="flex items-start sm:items-center gap-2 text-xs text-text-main">
            <Check
              className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5 sm:mt-0"
              aria-hidden="true"
            />
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span className="font-mono font-semibold text-brand-gold tracking-wide">
                {appliedPromo.code}
              </span>
              {appliedPromo.label && (
                <span className="text-emerald-300 font-medium">{appliedPromo.label}</span>
              )}
              {appliedPromo.discountCents > 0 && (
                <span className="text-text-dim">
                  (Save {formatMoney(appliedPromo.discountCents, appliedPromo.currency)})
                </span>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onRemove}
            disabled={disabled || validating}
            className="inline-flex items-center gap-1 self-start sm:self-auto px-2.5 py-1 rounded-xs border border-border-main bg-bg-panel text-[11px] font-medium text-text-dim hover:text-text-main hover:border-brand-gold/60 transition-colors cursor-pointer disabled:opacity-50"
          >
            <X className="w-3 h-3" aria-hidden="true" />
            <span>Remove</span>
          </button>
        </div>
      ) : (
        <div className="flex gap-2">
          <input
            id={inputId}
            type="text"
            value={codeInput}
            onChange={(e) => onCodeInputChange(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={disabled || validating}
            autoComplete="off"
            spellCheck={false}
            placeholder="Enter promo code"
            className="flex-1 min-w-0 min-h-[42px] px-3 py-2 text-base sm:text-xs font-mono uppercase tracking-wider bg-bg-panel border border-border-main text-text-main placeholder:font-sans placeholder:normal-case placeholder:tracking-normal placeholder:text-text-dim/70 rounded-xs focus:outline-none focus:border-brand-gold disabled:opacity-50"
          />
          <button
            type="button"
            onClick={onApply}
            disabled={disabled || validating || !codeInput.trim()}
            className="min-h-[42px] px-4 rounded-xs border border-brand-gold/60 bg-brand-gold/10 text-brand-gold hover:bg-brand-gold hover:text-bg-dark text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed shrink-0"
          >
            {validating ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                <span>Applying…</span>
              </>
            ) : (
              <span>Apply</span>
            )}
          </button>
        </div>
      )}

      {promoError && (
        <p role="alert" className="text-xs text-fire-yang leading-snug">
          {promoError}
        </p>
      )}
    </div>
  );
}
