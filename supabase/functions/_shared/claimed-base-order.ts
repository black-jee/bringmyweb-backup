// The database claim commits before the provider POST. An uncertain result must
// not release the claim or allow a new payable order. No provider secrets are logged.
type Lane = "live" | "test";
type Admin = { rpc: (name: string, args: Record<string, unknown>) => PromiseLike<{data?: unknown; error?: unknown}> };
type Order = { order_id: string; receipt: string; amount_minor: number; currency: string };
type Transport = () => Promise<{ok: boolean; body: unknown}>;
export async function createClaimedBaseOrder(mode: Lane, admin: Admin, order: Order, post: Transport) {
  const args = {p_order_id: order.order_id};
  const claimName = mode === "live" ? "claim_site_live_publishing_provider_request" : "claim_site_test_payment_provider_request";
  const attachName = mode === "live" ? "attach_site_live_publishing_provider_order" : "attach_site_test_payment_provider_order";
  const unknownName = mode === "live" ? "mark_site_live_publishing_order_provider_unknown" : "mark_site_test_payment_order_provider_unknown";
  const recovery = {error: mode === "live" ? "payment_order_reconciliation_pending" : "test_payment_order_reconciliation_pending", orderRecordId: order.order_id, reconciliationRequired: true};
  try {
    const claim = await admin.rpc(claimName, args);
    if (claim.error || claim.data !== true) return {status: claim.error ? 503 : 409, body: recovery} as const;
  } catch { return {status:503,body:recovery} as const; }
  // Even if marking uncertainty fails, the committed requesting state remains
  // durable. Recovery by receipt is the only safe next action.
  const uncertain = async () => {
    try { await admin.rpc(unknownName,args); } catch { /* Durable claim remains. */ }
    return {status:503,body:recovery} as const;
  };
  try {
    const result = await post();
    if (!result.ok) return await uncertain();
    const provider = result.body && typeof result.body === "object" && !Array.isArray(result.body) ? result.body as Record<string, unknown> : null;
    if (!provider || typeof provider.id !== "string" || !/^order_[A-Za-z0-9_-]{1,120}$/.test(provider.id) ||
      provider.status !== "created" || provider.amount !== order.amount_minor || provider.currency !== order.currency ||
      provider.receipt !== order.receipt) return await uncertain();
    const attached = await admin.rpc(attachName,{...args,p_provider_order_id:provider.id});
    if (attached.error || attached.data !== true) return await uncertain();
    return {status:200,providerId:provider.id} as const;
  } catch { return await uncertain(); }
}
