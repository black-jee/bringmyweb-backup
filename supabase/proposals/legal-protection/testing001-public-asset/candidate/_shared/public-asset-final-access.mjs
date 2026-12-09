// Fail closed after object retrieval. No mutation, cache or retries.
// Checks are deliberately sequential, ending with the canonical entitlement.
// A restriction committed after this final check can still race an in-flight
// response; bytes already delivered cannot be remotely recalled.
export async function confirmCurrentPublicAssetAccess({expectedVersionId,readRelease,readPublication,readEntitlement}) {
  if (typeof expectedVersionId !== "string" || !expectedVersionId) return false;
  try {
    if (await readRelease() !== true) return false;
    const publication = await readPublication();
    if (publication?.is_published !== true || publication.version_id !== expectedVersionId) return false;
    return await readEntitlement() === true;
  } catch { return false; }
}
