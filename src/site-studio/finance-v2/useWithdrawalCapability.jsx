import React,{useEffect,useState} from "react";
import {withdrawalPresentation} from "./withdrawal-capability-model.js";
const settings={deployment:import.meta.env.VITE_SITE_STUDIO_DEPLOYMENT_ENVIRONMENT,url:import.meta.env.VITE_SUPABASE_URL,flag:import.meta.env.VITE_FINANCE_V2_REFUNDS_ENABLED};
const scoped=settings.deployment==="preview"&&settings.url==="https://vctyqqzedytovfsayqae.supabase.co";
export function useWithdrawalCapability(client,refreshKey){
 const [result,setResult]=useState(null),[revision,setRevision]=useState(0);
 useEffect(()=>{
  if(!scoped)return;
  let live=true,generation=0,timer=null,controller=null;
  const refresh=()=>{const current=++generation;controller?.abort();clearTimeout(timer);setResult(null);
   timer=setTimeout(async()=>{if(!live||generation!==current)return;const requestController=new AbortController();controller=requestController;const signal=requestController.signal;const timeout=setTimeout(()=>requestController.abort(),12000);
   try{const r=await client.rpc("finance_v2_withdrawal_capability").abortSignal(signal);if(live&&generation===current)setResult({client,mode:withdrawalPresentation({...settings,capability:r.error?null:r.data})});}
   catch{if(live&&generation===current)setResult({client,mode:"paused"});}finally{clearTimeout(timeout);}
   },0);
  };
  const subscription=client?.auth?.onAuthStateChange?.(()=>refresh())?.data?.subscription;
  refresh();
  return()=>{live=false;generation++;clearTimeout(timer);controller?.abort();subscription?.unsubscribe();};
 },[client,refreshKey,revision]);
 return {mode:scoped?(result?.client===client?result.mode:"checking"):"legacy",refresh:()=>setRevision(v=>v+1)};
}
export function WithdrawalReleaseStatus({mode,refresh}){
 return <section className="bmw-affiliate-workspace" aria-label="Withdrawal availability"><h2>Withdrawals</h2><p role="status">{mode==="checking"?"Checking the current withdrawal programme…":"Withdrawals are temporarily unavailable. Your recorded earnings are preserved. Refresh to check availability."}</p><button type="button" disabled={mode==="checking"} onClick={refresh}>Refresh withdrawal status</button></section>;
}
