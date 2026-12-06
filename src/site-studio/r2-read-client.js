const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const TRUSTED_ORIGIN = 'https://bringmyweb-assets-preview.blackjee-learn.workers.dev';
const R2_ID = /^ast_r2_[A-Za-z0-9_-]{8,58}$/;
const TYPES = new Set(['image/jpeg','image/png','image/webp','image/avif']);
const MAX = 3 * 1024 * 1024;
export const isR2AssetId = value => typeof value === 'string' && R2_ID.test(value);
function assetUrl(endpoint, projectId, assetId, lane) {
  let base;
  try { base = new URL(endpoint); } catch { throw Error('Secure image delivery is not configured.'); }
  if (base.origin !== TRUSTED_ORIGIN || base.username || base.password || base.pathname !== '/' || base.search || base.hash || !UUID.test(projectId) || !isR2AssetId(assetId)) throw Error('Secure image delivery is not configured.');
  return base.origin + '/v1/' + lane + '/' + projectId + '/' + assetId;
}
export function ownerR2AssetUrl(endpoint, projectId, assetId) {
  return assetUrl(endpoint, projectId, assetId, 'assets');
}
export function publicR2AssetUrl(endpoint, projectId, assetId) {
  return assetUrl(endpoint, projectId, assetId, 'public-assets');
}
// Owner reads use Authorization, never token-bearing URLs. The caller owns
// the returned Blob and must revoke any object URL on project/session change.
export async function fetchOwnerR2Image({endpoint,projectId,assetId,accessToken,fetcher=fetch,signal}) {
  const url = ownerR2AssetUrl(endpoint,projectId,assetId);
  if (typeof accessToken !== 'string' || accessToken.length > 8192 || !/^[-A-Za-z0-9_]+\.[-A-Za-z0-9_]+\.[-A-Za-z0-9_]+$/.test(accessToken)) throw Error('Sign in again to view your images.');
  const response = await fetcher(url,{method:'GET',headers:{Authorization:'Bearer '+accessToken},credentials:'omit',redirect:'error',cache:'no-store',signal});
  const type = response.headers.get('Content-Type')?.toLowerCase().trim();
  const length = response.headers.get('Content-Length');
  if (response.status !== 200 || !TYPES.has(type) || !length || !/^\d+$/.test(length) || +length < 1 || +length > MAX || !response.body) {
    await response.body?.cancel().catch(()=>{});
    throw Error('Private image is not available.');
  }
  const reader = response.body.getReader();
  const bytes = new Uint8Array(+length);
  let offset=0;
  try {
    while(true) {
      const {done,value}=await reader.read();
      if(done)break;
      if(!(value instanceof Uint8Array)||offset+value.length>bytes.length){await reader.cancel();throw Error('Invalid image response.');}
      bytes.set(value,offset);offset+=value.length;
    }
  } finally {reader.releaseLock();}
  if(offset!==bytes.length)throw Error('Incomplete image response.');
  return new Blob([bytes],{type});
}
