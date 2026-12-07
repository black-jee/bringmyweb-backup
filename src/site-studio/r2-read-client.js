const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
// These are exact account-owned origins, never a suffix match or runtime URL override.
export const R2_TARGETS=Object.freeze({
 preview:Object.freeze({endpoint:'https://bringmyweb-assets-preview.blackjee-learn.workers.dev',supabaseUrl:'https://vctyqqzedytovfsayqae.supabase.co'}),
 production:Object.freeze({endpoint:'https://bringmyweb-assets-production.blackjee-learn.workers.dev',supabaseUrl:'https://gttcbcmwibafbvkebhhh.supabase.co'})
});
export function trustedR2Target(endpoint){
 try{
  const url=new URL(endpoint);
  if(url.username||url.password||url.pathname!=='/'||url.search||url.hash||url.port)return null;
  return Object.values(R2_TARGETS).find(t=>t.endpoint===url.origin)??null;
 }catch{return null;}
}
// Routing guard only: the Worker still verifies the JWT with the exact Auth API.
export function tokenMatchesR2Target(endpoint,token){
 const target=trustedR2Target(endpoint);
 if(!target||typeof token!=='string'||token.length>8192||!/^[-A-Za-z0-9_]+\.[-A-Za-z0-9_]+\.[-A-Za-z0-9_]+$/.test(token))return false;
 try{
  const claims=JSON.parse(atob(token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/')));
  return claims?.iss===target.supabaseUrl+'/auth/v1'&&claims?.role==='authenticated'&&claims?.is_anonymous!==true;
 }catch{return false;}
}
const R2_ID = /^ast_r2_[A-Za-z0-9_-]{8,58}$/;
const TYPES = new Set(['image/jpeg','image/png','image/webp','image/avif']);
const MAX = 3 * 1024 * 1024;
export const isR2AssetId = value => typeof value === 'string' && R2_ID.test(value);
function assetUrl(endpoint, projectId, assetId, lane) {
  let base;
  try { base = new URL(endpoint); } catch { throw Error('Secure image delivery is not configured.'); }
  if (!trustedR2Target(endpoint) || !UUID.test(projectId) || !isR2AssetId(assetId)) throw Error('Secure image delivery is not configured.');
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
  if (!tokenMatchesR2Target(endpoint,accessToken)) throw Error('Sign in again to view your images.');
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
