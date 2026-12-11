// Presentation only. All entitlement authorization remains on the server.
export function normalizeEntitlement(data,error) {
 const row=Array.isArray(data) && data.length===1 ? data[0] : Array.isArray(data) ? null : data;
 const fail={status:'unavailable',type:null,expiresAt:null,error:true};
 if(error||!row||!['eligible','active','expired','unavailable'].includes(row.entitlement_status))return fail;
 const {entitlement_status:status,entitlement_type:type,expires_at:expiresAt}=row;
 if((status==='active'||status==='expired')&&(!['trial','paid','grace','complimentary'].includes(type)||typeof expiresAt!=='string'||!Number.isFinite(Date.parse(expiresAt))))return fail;
 if(status==='eligible'&&!['trial','complimentary'].includes(type))return fail;
 return {status,type:type||null,expiresAt:expiresAt||null,error:false};
}
export function activeEntitlement(state,now=Date.now()){return state?.status==='active'&&!state.error&&Number.isFinite(Date.parse(state.expiresAt))&&Date.parse(state.expiresAt)>now;}
export function activePaid(state,now=Date.now()){return activeEntitlement(state,now)&&state.type==='paid';}
export function trialAction(state,enabled,now=Date.now()){
 if(!state||state.error)return null;
 if(enabled&&state.status==='eligible'&&state.type==='trial')return 'activate';
 if(activeEntitlement(state,now)&&state.type==='trial')return 'republish';
 return null;
}
export function complimentaryAction(state,enabled,now=Date.now()){
 if(!enabled||!state||state.error||state.type!=='complimentary')return null;
 if(state.status==='eligible')return 'activate';
 return activeEntitlement(state,now)?'republish':null;
}
export function confirmedPublication(data,projectId){
 const row=Array.isArray(data)&&data.length===1?data[0]:Array.isArray(data)?null:data;
 return row?.project_id===projectId&&typeof row.slug==='string'&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(row.slug)?row:null;
}
