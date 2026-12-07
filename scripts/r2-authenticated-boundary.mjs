// Read-only hosted Testing001 boundary checks. No storage writes, no token logging.
import {API} from './preview-authenticated-policy.mjs';
const ID='00000000-0000-4000-8000-000000000001';
const ASSET='ast_r2_qa_boundary_20261207';
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export class R2BoundaryError extends Error {constructor(code){super('R2 boundary validation failed');this.code=code;}}
function check(condition,code){if(!condition)throw new R2BoundaryError(code);}
export async function checkAuthenticatedR2Boundary({accessToken,publicKey,request=fetch}){
 check(typeof accessToken==='string'&&accessToken.length<=8192&&/^[-A-Za-z0-9_]+\.[-A-Za-z0-9_]+\.[-A-Za-z0-9_]+$/.test(accessToken),'invalid session token');
 check(typeof publicKey==='string'&&(/^sb_publishable_[A-Za-z0-9_-]+$/.test(publicKey)||/^[-A-Za-z0-9_]+\.[-A-Za-z0-9_]+\.[-A-Za-z0-9_]+$/.test(publicKey)),'invalid public key');
 const claims=JSON.parse(Buffer.from(accessToken.split('.')[1],'base64url').toString('utf8'));
 check(claims.role==='authenticated'&&UUID.test(claims.sub)&&UUID.test(claims.session_id)&&claims.iss===API+'/auth/v1'&&claims.is_anonymous!==true,'wrong authenticated session');
 // Legacy JWT public key must be anon, never a server credential.
 if(!publicKey.startsWith('sb_publishable_'))check(JSON.parse(Buffer.from(publicKey.split('.')[1],'base64url').toString('utf8')).role==='anon','not public key');
 const headers={apikey:publicKey,Authorization:'Bearer '+accessToken,'Content-Type':'application/json'};
 const send=async(path,body)=>request(API+path,{method:body===undefined?'GET':'POST',headers,body:body===undefined?undefined:JSON.stringify(body),redirect:'error',signal:AbortSignal.timeout(10000)});
 const auth=await send('/auth/v1/user');
 check(auth.status===200,'session not verified by Auth');
 const user=await auth.json();check(user.id===claims.sub&&user.is_anonymous!==true,'Auth identity mismatch');
 const profile=await send('/rest/v1/profiles?select=platform_role&id=eq.'+claims.sub);
 check(profile.status===200,'profile unavailable');
 const profiles=await profile.json();check(Array.isArray(profiles)&&profiles.length===1&&profiles[0].platform_role!=='owner'&&typeof profiles[0].platform_role==='string','not dedicated non-owner QA');
 const projects=await send('/rest/v1/site_projects?select=id&owner_user_id=eq.'+claims.sub+'&limit=2');
 check(projects.status===200,'project inventory unavailable');
 const rows=await projects.json();check(Array.isArray(rows)&&rows.every(r=>UUID.test(r.id)),'invalid project inventory');
 const operations=[
 ['authorize_site_r2_owner_read',{p_owner_user_id:claims.sub,p_session_id:claims.session_id,p_project_id:ID,p_asset_id:ASSET}],
 ['get_site_r2_asset_metadata',{p_project_id:ID,p_asset_id:ASSET}],
 ['get_site_r2_public_read_document',{p_project_id:ID,p_asset_id:ASSET}],
 ['list_site_r2_account_cleanup',{p_owner_user_id:claims.sub}]
 ];
 for(const [name,args] of operations){
  const result=await send('/rest/v1/rpc/'+name,args);
  check([401,403].includes(result.status)&&(await result.json())?.code==='42501','service-only RPC not denied: '+name);
 }
 return {verifiedAuth:true,nonOwner:true,projectInventory:rows.length===0?'empty':rows.length===1?'one':'two_or_more',denied:operations.length};
}
