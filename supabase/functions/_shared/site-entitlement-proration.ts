/**
 * Server-side integer-only proration primitives for one-time site entitlements.
 *
 * This module is deliberately pure. Callers must load and lock the source
 * entitlement from Postgres; browser-provided prices, timestamps and durations
 * are never authoritative.
 */

export type ProrationInput = {
  sourcePaidAmountMinor: number;
  sourceDurationSeconds: number;
  remainingSeconds: number;
  targetPlanAmountMinor: number;
};

export type ProrationQuote = {
  sourcePaidAmountMinor: number;
  sourceDurationSeconds: number;
  remainingSeconds: number;
  unusedCreditMinor: number;
  targetPlanAmountMinor: number;
  amountDueMinor: number;
};

function requireSafeNonNegativeInteger(value: number, field: string): bigint {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new TypeError(`invalid_${field}`);
  }
  return BigInt(value);
}

/**
 * Credit is floored to the nearest paise so rounding never over-credits.
 * Remaining time is clamped to the original paid period.
 */
export function calculateUpgradeProration(input: ProrationInput): ProrationQuote {
  const paid = requireSafeNonNegativeInteger(input.sourcePaidAmountMinor, "source_paid_amount");
  const duration = requireSafeNonNegativeInteger(input.sourceDurationSeconds, "source_duration");
  const remainingRaw = requireSafeNonNegativeInteger(input.remainingSeconds, "remaining_seconds");
  const target = requireSafeNonNegativeInteger(input.targetPlanAmountMinor, "target_plan_amount");

  if (paid <= 0n || duration <= 0n || target <= 0n) {
    throw new TypeError("invalid_proration_amount_or_duration");
  }

  const remaining = remainingRaw > duration ? duration : remainingRaw;
  const calculatedCredit = (paid * remaining) / duration;
  const credit = calculatedCredit > target ? target : calculatedCredit;
  const due = target - credit;

  return {
    sourcePaidAmountMinor: Number(paid),
    sourceDurationSeconds: Number(duration),
    remainingSeconds: Number(remaining),
    unusedCreditMinor: Number(credit),
    targetPlanAmountMinor: Number(target),
    amountDueMinor: Number(due),
  };
}
