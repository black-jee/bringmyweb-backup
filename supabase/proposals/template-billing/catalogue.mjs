// Review-only contract. Do not use for checkout until the coordinated SQL/Edge migration is validated.
// Inputs to resolve must come from the trusted project/draft identity, never a visitor's package claim.
export function createTemplateCatalogue(releases) {
  const records = new Map();
  for (const release of releases) {
    if (!release || !/^tpl_[a-z0-9_]+$/.test(release.packageId) ||
        !Number.isSafeInteger(release.revision) || release.revision < 1 || release.currency !== "INR" ||
        !Array.isArray(release.plans) || !release.plans.length) throw new Error("Invalid catalogue release");
    const key = release.packageId + ":" + release.revision;
    if (records.has(key)) throw new Error("Duplicate catalogue release");
    const plans = new Map();
    for (const plan of release.plans) {
      if (!/^publish_[a-z0-9_]+$/.test(plan.id) || plans.has(plan.id) ||
          !Number.isSafeInteger(plan.amountMinor) || plan.amountMinor < 1 ||
          !Number.isSafeInteger(plan.durationDays) || plan.durationDays < 1 || plan.durationDays > 3660) throw new Error("Invalid catalogue plan");
      plans.set(plan.id, Object.freeze({packageId:release.packageId, pricingRevision:release.revision,
        planId:plan.id, amountMinor:plan.amountMinor, durationDays:plan.durationDays, currency:release.currency}));
    }
    records.set(key,plans);
  }
  return Object.freeze({
    resolve(packageId, revision, planId) {
      if (typeof packageId !== "string" || !Number.isSafeInteger(revision) || typeof planId !== "string") throw new Error("Exact catalogue identity required");
      const snapshot = records.get(packageId + ":" + revision)?.get(planId);
      if (!snapshot) throw new Error("Unknown template pricing release or plan");
      return snapshot;
    }
  });
}
