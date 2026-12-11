import {useEffect,useState} from "react";
import {validateRefundNotifications} from "./refund-notifications-model.js";
export const refundUpdatesPreview=import.meta.env.VITE_SITE_STUDIO_DEPLOYMENT_ENVIRONMENT==="preview"&&import.meta.env.VITE_SUPABASE_URL==="https://vctyqqzedytovfsayqae.supabase.co"&&import.meta.env.VITE_FINANCE_V2_REFUNDS_ENABLED==="true";
const key=r=>r.request_id+":"+r.event;
export function useCustomerRefundUpdates(client,scope,open){
 const [state,setState]=useState(null),[seen,setSeen]=useState(null);
 useEffect(()=>{
  if(!scope||!refundUpdatesPreview){setState(null);return;}
  let active=true,controller=null,timeout=null,scheduled=null,generation=0;
  const cancel=()=>{generation++;controller?.abort();controller=null;clearTimeout(timeout);clearTimeout(scheduled);};
  async function check(){
   if(!active||controller)return;
   const token=++generation,request=new AbortController();controller=request;
   timeout=setTimeout(()=>request.abort(),10000);
   try{const r=await client.rpc("finance_v2_my_refund_notifications",{p_limit:30}).abortSignal(request.signal);if(r.error)throw r.error;const rows=validateRefundNotifications(r.data);if(active&&token===generation)setState({scope,rows,error:false});}
   catch{if(active&&token===generation)setState({scope,rows:null,error:true});}
   finally{if(token===generation){clearTimeout(timeout);controller=null;}}
  }
  const restart=()=>{cancel();if(!active)return;setState(null);scheduled=setTimeout(()=>void check(),0);};
  const sub=client.auth?.onAuthStateChange?.(restart)?.data?.subscription;
  restart();const interval=setInterval(()=>void check(),30000);
  return()=>{active=false;cancel();clearInterval(interval);sub?.unsubscribe();};
 },[client,scope]);
 const current=scope&&state?.scope===scope?state:null;
 // Acknowledgement is session-local; no backend mutation.
 useEffect(()=>{
  if(!open||!current?.rows)return;
  setSeen(old=>{const previous=old?.scope===scope?old.keys:[];return {scope,keys:[...new Set([...previous,...current.rows.map(key)])].slice(-100)};});
 },[open,current,scope]);
 const unread=current?.rows?.filter(r=>seen?.scope!==scope||!seen.keys.includes(key(r))).length??0;
 return {enabled:refundUpdatesPreview,rows:current?.rows??null,error:current?.error===true,unread};
}
