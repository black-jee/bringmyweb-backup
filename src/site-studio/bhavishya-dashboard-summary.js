export function summarizeSiteEntitlements(input) {
  const rows = Array.isArray(input) ? input : [];
  const owners = new Set(rows.map((row) => row?.owner_user_id).filter(Boolean));
  const paidStatuses = new Set(["active", "grace", "cancelled", "completed"]);

  return {
    totalWebsites: rows.length,
    customersWithWebsites: owners.size,
    publishedWebsites: rows.filter((row) => row?.public_status === "published").length,
    activeTrials: rows.filter((row) => row?.billing_status === "trialing").length,
    paidWebsites: rows.filter((row) =>
      paidStatuses.has(row?.billing_status)
      || (row?.billing_status === "paused" && Boolean(row?.billing_plan_id))
    ).length,
    needsReview: rows.filter((row) => Boolean(row?.needs_review)).length
  };
}
