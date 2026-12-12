import {useEffect,useState} from "react";
import {normalizeEntitlement} from "../entitlement-ui.js";
import {mySitesPaymentAttention} from "./my-sites-card-presentation.js";

// Use the same read-only RPCs as the existing Billing UI. Scope every result
// to the current account, website set, release flags and refresh revision.
export function useMySitesCardStatus({client,ownerId,sites,revision,enabled,readAccess,readPayments,validateHistory}){
 const ids=JSON.stringify([...new Set(sites.map(s=>s.id))].sort());
 const scope=enabled&&ownerId&&ids!=="[]"&&(readAccess||readPayments)?JSON.stringify([ownerId,ids,revision,readAccess,readPayments]):"";
 const [result,setResult]=useState({scope:"",access:{},payments:{}});
 useEffect(()=>{
  let live=true;
  setResult(previous=>previous.scope===scope&&!scope?previous:{scope,access:{},payments:{}});
  if(!scope)return;
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),20000);
  const pending=JSON.parse(ids);let cursor=0;
  const update=fn=>{if(live&&!controller.signal.aborted)setResult(previous=>previous.scope===scope?fn(previous):previous);};
  async function worker(){
   while(live&&!controller.signal.aborted&&cursor<pending.length){
    const project=pending[cursor++];let value;
    try{const r=await client.rpc("get_my_site_publishing_entitlement",{p_project_id:project}).abortSignal(controller.signal);value=normalizeEntitlement(r.data,r.error);}catch{value=normalizeEntitlement(null,true);}
    update(previous=>({...previous,access:{...previous.access,[project]:value}}));
   }
  }
  async function history(){
   try{
    const r=await client.rpc("finance_v2_my_history",{p_project:null}).abortSignal(controller.signal);
    if(r.error)throw r.error;
    const verified=validateHistory(r.data,null);
    const payments=mySitesPaymentAttention(verified.rows,pending);
    update(previous=>({...previous,payments}));
   }catch{/* Unavailable history never means there is no pending payment. */}
  }
  const tasks=readAccess?Array.from({length:Math.min(4,pending.length)},()=>worker()):[];
  if(readPayments&&pending.length)tasks.push(history());
  void Promise.all(tasks).finally(()=>clearTimeout(timer));
  return()=>{live=false;controller.abort();clearTimeout(timer);};
 },[client,scope,ids,readAccess,readPayments,validateHistory]);
 return scope&&result.scope===scope?result:{access:{},payments:{}};
}
