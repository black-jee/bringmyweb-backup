// Review-only RPC adapter; inject the existing server-side authenticated RPC transport.
// Do not import into frontend code or enable before the SQL package passes validation.
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const ASSET=/^ast_r2_[A-Za-z0-9_-]{8,58}$/;
export function createActiveAccountRecoveryAdapter(rpc){
 if(typeof rpc!=='function')throw new TypeError('Trusted RPC transport required');
 const valid=(p,a)=>typeof p==='string'&&typeof a==='string'&&UUID.test(p)&&ASSET.test(a);
 return {
  async listAbandonedReservations(){return await rpc('list_site_r2_abandoned_reservations',{});},
  async claimAbandonedReservation(p,a){
   if(!valid(p,a))return null;
   const claim=await rpc('claim_site_r2_abandoned_reservation',{p_project_id:p,p_asset_id:a});
   return typeof claim==='string'&&UUID.test(claim)?claim:null;
  },
  async finalizeAbandonedReservation(p,a,c){
   if(!valid(p,a)||typeof c!=='string'||!UUID.test(c))return false;
   return await rpc('finalize_site_r2_abandoned_reservation',{p_project_id:p,p_asset_id:a,p_claim:c})===true;
  },
  async reserveWrite(){return await rpc('reserve_site_r2_operation',{p_class:'A'})===true;},
  async reserveRead(){return await rpc('reserve_site_r2_operation',{p_class:'B'})===true;}
 };
}
