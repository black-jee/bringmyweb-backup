import { assertEquals, assertThrows } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { calculateUpgradeProration } from "./site-entitlement-proration.ts";

Deno.test("proration floors unused value to whole paise", () => {
  const quote = calculateUpgradeProration({
    sourcePaidAmountMinor: 70000,
    sourceDurationSeconds: 90 * 24 * 60 * 60,
    remainingSeconds: 40 * 24 * 60 * 60,
    targetPlanAmountMinor: 120000,
  });
  assertEquals(quote.unusedCreditMinor, 31111);
  assertEquals(quote.amountDueMinor, 88889);
});

Deno.test("expired entitlement receives no credit", () => {
  const quote = calculateUpgradeProration({
    sourcePaidAmountMinor: 30000,
    sourceDurationSeconds: 30 * 24 * 60 * 60,
    remainingSeconds: 0,
    targetPlanAmountMinor: 70000,
  });
  assertEquals(quote.unusedCreditMinor, 0);
  assertEquals(quote.amountDueMinor, 70000);
});

Deno.test("remaining time is clamped to original period", () => {
  const quote = calculateUpgradeProration({
    sourcePaidAmountMinor: 30000,
    sourceDurationSeconds: 30,
    remainingSeconds: 90,
    targetPlanAmountMinor: 70000,
  });
  assertEquals(quote.unusedCreditMinor, 30000);
  assertEquals(quote.amountDueMinor, 40000);
});

Deno.test("credit is capped at target plan price", () => {
  const quote = calculateUpgradeProration({
    sourcePaidAmountMinor: 120000,
    sourceDurationSeconds: 10,
    remainingSeconds: 10,
    targetPlanAmountMinor: 70000,
  });
  assertEquals(quote.unusedCreditMinor, 70000);
  assertEquals(quote.amountDueMinor, 0);
});

Deno.test("invalid money and duration values are rejected", () => {
  assertThrows(() => calculateUpgradeProration({
    sourcePaidAmountMinor: -1,
    sourceDurationSeconds: 100,
    remainingSeconds: 50,
    targetPlanAmountMinor: 70000,
  }), TypeError);
  assertThrows(() => calculateUpgradeProration({
    sourcePaidAmountMinor: 70000,
    sourceDurationSeconds: 0,
    remainingSeconds: 0,
    targetPlanAmountMinor: 120000,
  }), TypeError);
  assertThrows(() => calculateUpgradeProration({
    sourcePaidAmountMinor: Number.MAX_SAFE_INTEGER + 1,
    sourceDurationSeconds: 100,
    remainingSeconds: 50,
    targetPlanAmountMinor: 120000,
  }), TypeError);
});
