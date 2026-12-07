import { isR2AssetId, publicR2AssetUrl, fetchOwnerR2Image, R2_TARGETS, trustedR2Target } from './r2-read-client.js';
import { resolveScopedR2Images } from './r2-image-scope.mjs';
const TESTING = 'https://vctyqqzedytovfsayqae.supabase.co';
export function previewR2Endpoint({ enabled, environment, supabaseUrl, privateDelivery, endpoint }) {
  if (enabled !== true || environment !== 'preview' || supabaseUrl !== TESTING || privateDelivery !== true) return null;
  try {
    const url = new URL(endpoint);
    if (url.protocol !== 'https:' || url.port || url.username || url.password || url.pathname !== '/' || url.search || url.hash || url.hostname !== 'bringmyweb-assets-preview.blackjee-learn.workers.dev') return null;
    return url.origin;
  } catch { return null; }
}
// Production is a separate opt-in; existing Preview callers retain their strict guard.
export function releasedR2Endpoint(config){
 if(config.environment==='preview')return previewR2Endpoint(config);
 if(config.enabled!==true||config.environment!=='production'||config.privateDelivery!==true||config.productionReady!==true||config.productionSchemaReady!==true||config.publicEnforcement!==true)return null;
 const target=R2_TARGETS.production;
 return config.supabaseUrl===target.supabaseUrl&&trustedR2Target(config.endpoint)===target?target.endpoint:null;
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
