import {useEffect,useState} from "react";
import {loadRefundApi} from "./refund-api.js";
export function useRefundApi(client){
 const [resolved,setResolved]=useState(null);
 useEffect(()=>{
  let active=true,generation=0,timer=null;
  const settings={deployment:import.meta.env.VITE_SITE_STUDIO_DEPLOYMENT_ENVIRONMENT,url:import.meta.env.VITE_SUPABASE_URL,flag:import.meta.env.VITE_FINANCE_V2_REFUNDS_ENABLED};
  const refresh=()=>{const current=++generation;setResolved(null);clearTimeout(timer);
   // Do not await Supabase RPC from inside onAuthStateChange: the SDK may
   // still hold its auth lock. Schedule the capability check outside it.
   timer=setTimeout(()=>{if(active&&generation===current)void loadRefundApi(client,settings).then(api=>{if(active&&generation===current)setResolved({client,api});});},0);
  };
  const subscription=client?.auth?.onAuthStateChange?.(()=>refresh())?.data?.subscription;
  refresh();
  return()=>{active=false;generation++;clearTimeout(timer);subscription?.unsubscribe();};
 },[client]);
 return resolved?.client===client?resolved.api:null;
}
