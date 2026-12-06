type R2CleanupGate = (admin: any, userId: string) => Promise<void>;

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) &&
    value.every((entry: unknown) => typeof entry === "string" && entry.length > 0);
}

async function removeDeletionStorageManifests(
  admin: any,
  paymentEvidencePaths: string[],
  siteAssetPaths: string[],
): Promise<void> {
  for (let index = 0; index < paymentEvidencePaths.length; index += 100) {
    const { error } = await admin.storage.from("payment-evidence").remove(paymentEvidencePaths.slice(index, index + 100));
    if (error) throw new Error("Private payment evidence cleanup is pending and can be retried.");
  }

  const legacySiteAssetPaths = siteAssetPaths.filter((path) => !path.startsWith("private:"));
  const privateSiteAssetPaths = siteAssetPaths
    .filter((path) => path.startsWith("private:"))
    .map((path) => path.slice("private:".length));

  for (let index = 0; index < legacySiteAssetPaths.length; index += 100) {
    const { error } = await admin.storage.from("site-studio-assets").remove(legacySiteAssetPaths.slice(index, index + 100));
    if (error) throw new Error("Legacy Site Studio asset cleanup is pending and can be retried.");
  }
  for (let index = 0; index < privateSiteAssetPaths.length; index += 100) {
    const { error } = await admin.storage.from("site-studio-assets-private").remove(privateSiteAssetPaths.slice(index, index + 100));
    if (error) throw new Error("Private Site Studio asset cleanup is pending and can be retried.");
  }
}

async function confirmStorageCleanup(admin: any, userId: string): Promise<void> {
  const marked = await admin.rpc("mark_account_deletion_storage_cleanup_complete", {
    p_user_id: userId,
  });
  if (marked.error || marked.data !== true) {
    throw new Error("Storage cleanup could not be confirmed; the deletion barrier remains pending.");
  }
}

/**
 * Resume only an already-prepared deletion whose Auth identity is absent.
 * The service-role RPC verifies both conditions and returns the persisted
 * manifests; this path never creates a deletion job or deletes an Auth user.
 */
export async function resumeAccountDeletion(admin: any, userId: string, cleanupR2?: R2CleanupGate): Promise<void> {
  const resumed = await admin.rpc("resume_account_deletion_storage", { p_user_id: userId });
  const manifest = resumed.data;
  const paymentEvidencePaths: unknown = manifest?.payment_evidence_paths;
  const siteAssetPaths: unknown = manifest?.site_asset_paths;
  if (
    resumed.error ||
    !isStringArray(paymentEvidencePaths) ||
    !isStringArray(siteAssetPaths)
  ) {
    throw new Error("Could not verify the existing account-deletion recovery manifests.");
  }

  // Durable R2 cleanup is required before any storage completion receipt.
  await cleanupR2?.(admin, userId);
  await removeDeletionStorageManifests(
    admin,
    [...new Set<string>(paymentEvidencePaths)],
    [...new Set<string>(siteAssetPaths)],
  );
  await confirmStorageCleanup(admin, userId);

  const completed = await admin.rpc("complete_account_deletion_storage", { p_user_id: userId });
  if (completed.error || completed.data !== true) {
    throw new Error("Storage cleanup completed, but the account-deletion barrier remains pending.");
  }
}

export async function completeAccountDeletion(admin: any, userId: string, cleanupR2?: R2CleanupGate): Promise<void> {
  const prepared = await admin.rpc("prepare_account_deletion", { p_user_id: userId });

  let paymentEvidencePaths: string[];
  let siteAssetPaths: string[];

  if (prepared.error) {
    // Only an exact, known payment barrier may become a conflict response.
    // Recovery is allowed only when SQL reports a missing target account;
    // resumeAccountDeletion independently proves Auth absence and a durable job.
    const message = String(prepared.error.message ?? "");
    if (["site_publishing_payment_pending", "site_upgrade_payment_pending", "site_payment_resolution_required_before_deletion"].includes(message)) {
      throw new Error("site_publishing_payment_pending");
    }
    if (prepared.error.code === "P0002" && message === "target account does not exist") {
      await resumeAccountDeletion(admin, userId, cleanupR2);
      return;
    }
    throw new Error("Account deletion preparation could not be confirmed; no cleanup was started.");
  }

  const preparedPaymentPaths: unknown = prepared.data;
  if (!isStringArray(preparedPaymentPaths)) {
    throw new Error("Could not verify the private payment-evidence cleanup list.");
  }
  paymentEvidencePaths = [...new Set<string>(preparedPaymentPaths)];

  const siteAssets = await admin.rpc("prepare_site_asset_deletion", { p_user_id: userId });
  if (siteAssets.error) {
    throw new Error("Could not prepare public Site Studio asset cleanup.");
  }
  const preparedSitePaths: unknown = siteAssets.data;
  if (!isStringArray(preparedSitePaths)) {
    throw new Error("Could not verify the public Site Studio asset cleanup list.");
  }
  siteAssetPaths = [...new Set<string>(preparedSitePaths)];

  // Do not remove Auth while an R2 reservation or uncertain PUT remains.
  await cleanupR2?.(admin, userId);
  await removeDeletionStorageManifests(admin, paymentEvidencePaths, siteAssetPaths);

  const { error: deleteError } = await admin.auth.admin.deleteUser(userId);
  if (deleteError) {
    // A concurrent retry may already have deleted the identity. Treat that
    // specific outcome as success; preserve real Auth/network failures.
    const { data: remaining, error: lookupError } = await admin.auth.admin.getUserById(userId);
    const definitelyMissing = !remaining?.user && (
      !lookupError || lookupError.status === 404 || lookupError.code === "user_not_found"
    );
    if (!definitelyMissing) {
      throw new Error("Data cleanup completed, but Auth deletion is pending and can be retried.");
    }
  }

  // Auth absence is verified by the completion RPC. A separate privileged
  // receipt binds successful Storage removal to the exact persisted manifests.
  await confirmStorageCleanup(admin, userId);

  const completed = await admin.rpc("complete_account_deletion_storage", { p_user_id: userId });
  if (completed.error || completed.data !== true) {
    throw new Error("Auth deletion completed, but deletion-job cleanup is pending.");
  }
}
