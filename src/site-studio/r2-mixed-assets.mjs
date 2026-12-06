import { isR2AssetId, publicR2AssetUrl, fetchOwnerR2Image } from './r2-read-client.js';
import { resolveScopedR2Images } from './r2-image-scope.mjs';
const TESTING = 'https://vctyqqzedytovfsayqae.supabase.co';
export function previewR2Endpoint({ enabled, environment, supabaseUrl, privateDelivery, endpoint }) {
  if (enabled !== true || environment !== 'preview' || supabaseUrl !== TESTING || privateDelivery !== true) return null;
  try {
    const url = new URL(endpoint);
    if (url.protocol !== 'https:' || url.port || url.username || url.password || url.pathname !== '/' || url.search || url.hash || !/^bringmyweb-assets-preview\.[a-z0-9-]+\.workers\.dev$/.test(url.hostname)) return null;
    return url.origin;
  } catch { return null; }
}
// Keep every reserved R2 identifier out of legacy storage, even if malformed.
export async function resolveMixedAssets({ assetIds, projectId, endpoint, resolveLegacy, owner, lease, getSession, readImage = fetchOwnerR2Image }) {
  const ids = [...new Set(assetIds)];
  const legacy = ids.filter(id => !id.startsWith('ast_r2_'));
  const r2 = ids.filter(isR2AssetId);
  try {
    const legacyUrls = legacy.length ? await resolveLegacy({ sections: legacy.map(assetId => ({ assetId })) }, projectId) : {};
    if (lease && !lease.isCurrent()) throw Error('Image preview has changed.');
    // Disabled or thumbnail-only lane: leave R2 images unresolved, never fall back.
    if (!endpoint || !r2.length) return legacyUrls;
    if (!owner) return { ...legacyUrls, ...Object.fromEntries(r2.map(id => [id, publicR2AssetUrl(endpoint, projectId, id)])) };
    if (!lease || typeof getSession !== 'function') throw Error('Private image scope required.');
    const session = await getSession();
    if (session?.user?.id !== owner || typeof session?.access_token !== 'string') throw Error('Sign in again to view your images.');
    const urls = await resolveScopedR2Images({lease, assetIds:r2, readImage:(assetId,signal)=>readImage({endpoint,projectId,assetId,accessToken:session.access_token,signal})});
    return { ...legacyUrls, ...urls };
  } catch (error) {
    lease?.dispose();
    throw error;
  }
}
