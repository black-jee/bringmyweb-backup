const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const R2_ID = /^ast_r2_[A-Za-z0-9_-]{8,58}$/;
// The session is decoded only after the upstream Auth API verifies this token.
export function createR2UploadAuthorization({rpc, verifiedOwner}) {
  const issued = new WeakSet();
  return {
    async verify(token) {
      if (typeof token !== 'string' || token.length > 8192 || !/^[-A-Za-z0-9_]+\.[-A-Za-z0-9_]+\.[-A-Za-z0-9_]+$/.test(token)) return null;
      const ownerId = await verifiedOwner(token);
      if (typeof ownerId !== 'string' || !UUID.test(ownerId)) return null;
      try {
        const encoded = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
        const claims = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(encoded), c => c.charCodeAt(0))));
        if (claims.sub !== ownerId || typeof claims.session_id !== 'string' || !UUID.test(claims.session_id)) return null;
        const session = Object.freeze({ownerId, sessionId:claims.session_id});
        issued.add(session);
        return session;
      } catch { return null; }
    },
    async reserve(session, input) {
      if (!issued.has(session) || input?.ownerId !== session.ownerId || !UUID.test(input.projectId) || !R2_ID.test(input.assetId) || !Number.isSafeInteger(input.bytes) || input.bytes < 1 || input.bytes > 3145728) return false;
      // This RPC checks the live session and atomically reserves quota before PUT.
      return await rpc('reserve_site_r2_session_upload', {p_owner_user_id:session.ownerId,p_session_id:session.sessionId,p_project_id:input.projectId,p_asset_id:input.assetId,p_bytes:input.bytes}) === true;
    }
  };
}
