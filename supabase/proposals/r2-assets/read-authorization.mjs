const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ASSET = /^ast_[A-Za-z0-9_-]{4,64}$/;

// Decode only after the upstream Auth API has verified the same token.
function sessionId(token, owner) {
  try {
    const parts = token.split('.');
    if (parts.length !== 3 || !/^[A-Za-z0-9_-]+$/.test(parts[1])) return null;
    const segment = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const bytes = Uint8Array.from(atob(segment), c => c.charCodeAt(0));
    const claims = JSON.parse(new TextDecoder().decode(bytes));
    return claims.sub === owner && UUID.test(claims.session_id || '') ? claims.session_id : null;
  } catch { return null; }
}

export function createR2ReadAuthorization({ rpc, verifiedOwner, collectReferencedAssetIds }) {
  return {
    async owner(token, projectId, assetId) {
      if (!UUID.test(projectId) || !ASSET.test(assetId) || typeof token !== 'string' || token.length > 8192) return false;
      const owner = await verifiedOwner(token);
      if (typeof owner !== 'string' || !UUID.test(owner)) return false;
      const session = sessionId(token, owner);
      if (!session) return false;
      return await rpc('authorize_site_r2_owner_read', {
        p_owner_user_id: owner, p_session_id: session, p_project_id: projectId, p_asset_id: assetId
      }) === true;
    },
    async public(projectId, assetId) {
      if (!UUID.test(projectId) || !ASSET.test(assetId)) return false;
      const document = await rpc('get_site_r2_public_read_document', { p_project_id: projectId, p_asset_id: assetId });
      if (!document || typeof document !== 'object' || Array.isArray(document)) return false;
      return collectReferencedAssetIds(document).has(assetId);
    }
  };
}
