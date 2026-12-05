// Candidate replacement for the provider creation portion of the Test handler.
// The original auth, request parsing, order reservation, validation and success
// response remain unchanged. The transport is injected for offline tests.
export type Admin = { rpc: (name: string, args: Record<string, unknown>) => PromiseLike<{data?: unknown; error?: unknown}> };
export type Transport = (payload: Record<string, unknown>) => Promise<{ok: boolean; body: unknown}>;
export type Order = { upgrade_order_id: string; receipt: string; amount_minor: number | string };
export async function createClaimedTestUpgrade(admin: Admin, order: Order, payload: Record<string, unknown>, post: Transport) {
  const pending = { error: "test_payment_upgrade_reconciliation_pending", orderRecordId: order.upgrade_order_id, reconciliationRequired: true };
  const args = { p_upgrade_order_id: order.upgrade_order_id };
  try {
    const claim = await admin.rpc("claim_site_test_payment_upgrade_provider_request", args);
    if (claim.error || claim.data !== true) return { status: claim.error ? 503 : 202, body: pending } as const;
  } catch { return { status: 503, body: pending } as const; }
  // A successful claim is committed before this call. No retry of POST, even
  // if an HTTP response says rejection: receipt lookup/manual review is safer.
  try {
    const response = await post(payload);
    if (!response.ok) return { status: 503, body: pending } as const;
    const provider = response.body && typeof response.body === "object" && !Array.isArray(response.body)
      ? response.body as Record<string, unknown> : null;
    if (!provider || typeof provider.id !== "string" || !/^order_[A-Za-z0-9_-]{1,120}$/.test(provider.id)
      || provider.status !== "created" || provider.amount !== Number(order.amount_minor)
      || provider.currency !== "INR" || provider.receipt !== order.receipt)
      return { status: 503, body: pending } as const;
    const attached = await admin.rpc("reconcile_site_test_payment_upgrade_provider_order", {
      ...args, p_provider_order_id: provider.id, p_receipt: order.receipt,
      p_amount_minor: Number(order.amount_minor), p_currency: "INR",
    });
    if (attached.error || attached.data !== true) return { status: 503, body: pending } as const;
    return { status: 200, providerId: provider.id } as const;
  } catch { return { status: 503, body: pending } as const; }
}
