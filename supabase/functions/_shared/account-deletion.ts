function isNonEmptyStringArray(value: unknown): value is string[] {
  return Array.isArray(value) &&
    value.every((entry: unknown) => typeof entry === "string" && entry.length > 0);
}

export async function completeAccountDeletion(admin: any, userId: string): Promise<void> {
  const prepared = await admin.rpc("prepare_account_deletion", { p_user_id: userId });

  let paymentEvidencePaths: string[];
  let siteAssetPaths: string[];

  if (prepared.error) {
    // Auth may already be gone when the previous attempt failed only while
    // clearing the durable deletion-job row. Resume from the stored manifests;
    // do not rebuild paths from rows that Auth deletion may have cascaded away.
    const resumed = await admin.rpc("resume_account_deletion_storage", { p_user_id: userId });
    const manifest = resumed.data;
    const resumedPaymentPaths: unknown = manifest?.payment_evidence_paths;
    const resumedSitePaths: unknown = manifest?.site_asset_paths;
    if (
      resumed.error ||
      !isNonEmptyStringArray(resumedPaymentPaths) ||
      !isNonEmptyStringArray(resumedSitePaths)
    ) {
      throw new Error("Could not prepare or resume the account-deletion cleanup manifests.");
    }
    paymentEvidencePaths = [...new Set<string>(resumedPaymentPaths)];
    siteAssetPaths = [...new Set<string>(resumedSitePaths)];
  } else {
    const preparedPaymentPaths: unknown = prepared.data;
    if (!isNonEmptyStringArray(preparedPaymentPaths)) {
      // Never interpret an unexpected RPC payload as an empty Storage manifest.
      throw new Error("Could not verify the private payment-evidence cleanup list.");
    }
    paymentEvidencePaths = [...new Set<string>(preparedPaymentPaths)];

    const siteAssets = await admin.rpc("prepare_site_asset_deletion", { p_user_id: userId });
    if (siteAssets.error) {
      throw new Error("Could not prepare public Site Studio asset cleanup.");
    }
    const preparedSitePaths: unknown = siteAssets.data;
    if (!isNonEmptyStringArray(preparedSitePaths)) {
      throw new Error("Could not verify the public Site Studio asset cleanup list.");
    }
    siteAssetPaths = [...new Set<string>(preparedSitePaths)];
  }

  for (let index = 0; index < paymentEvidencePaths.length; index += 100) {
    const { error } = await admin.storage.from("payment-evidence").remove(paymentEvidencePaths.slice(index, index + 100));
    if (error) {
      // The SQL job and its paths remain durable; a retry can safely resume.
      throw new Error("Private payment evidence cleanup is pending and can be retried.");
    }
  }

  const legacySiteAssetPaths = siteAssetPaths.filter((path) => !path.startsWith("private:"));
  const privateSiteAssetPaths = siteAssetPaths.filter((path) => path.startsWith("private:")).map((path) => path.slice("private:".length));

  for (let index = 0; index < legacySiteAssetPaths.length; index += 100) {
    const { error } = await admin.storage.from("site-studio-assets").remove(legacySiteAssetPaths.slice(index, index + 100));
    if (error) throw new Error("Legacy Site Studio asset cleanup is pending and can be retried.");
  }
  for (let index = 0; index < privateSiteAssetPaths.length; index += 100) {
    const { error } = await admin.storage.from("site-studio-assets-private").remove(privateSiteAssetPaths.slice(index, index + 100));
    if (error) throw new Error("Private Site Studio asset cleanup is pending and can be retried.");
  }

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

  // Keep the deletion-job lock until Auth removal is confirmed. This prevents
  // a concurrent authenticated upload from creating a new orphaned asset.
  const completed = await admin.rpc("complete_account_deletion_storage", { p_user_id: userId });
  if (completed.error) {
    throw new Error("Auth deletion completed, but deletion-job cleanup is pending.");
  }
}
