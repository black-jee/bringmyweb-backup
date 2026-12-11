import {useEffect,useState} from "react";
import {validateRefundAttention} from "./refund-attention-model.js";
// No customer contact details or payment identifiers are loaded by the bell.
import {validateAffiliateAttention} from "./affiliate-attention-model.js";
function useOwnerAttention(client,scope,revision,rpcName,validate){
 const [state,setState]=useState(null);
 useEffect(()=>{
  if(!scope){setState(null);return;}
  let active=true,controller=null,timer=null,scheduled=null,generation=0;
  const cancel=()=>{generation++;controller?.abort();controller=null;clearTimeout(timer);clearTimeout(scheduled);};
  async function check(){
   if(!active||controller)return;
   const token=++generation,request=new AbortController();controller=request;
   timer=setTimeout(()=>request.abort(),10000);
   try{
    const r=await client.rpc(rpcName).abortSignal(request.signal);
    if(r.error)throw r.error;
    const data=validate(r.data);
    if(active&&token===generation)setState({scope,data,error:false});
   }catch{if(active&&token===generation)setState({scope,data:null,error:true});}
   finally{if(token===generation){clearTimeout(timer);controller=null;}}
  }
  const restart=()=>{cancel();if(!active)return;setState(null);scheduled=setTimeout(()=>void check(),0);};
  const subscription=client.auth?.onAuthStateChange?.(restart)?.data?.subscription;
  restart();
  const interval=setInterval(()=>void check(),30000);
  return()=>{active=false;cancel();clearInterval(interval);subscription?.unsubscribe();};
 },[client,scope,revision,rpcName,validate]);
 return state?.scope===scope?state:null;
}

export function useOwnerRefundAttention(client,scope,revision){return useOwnerAttention(client,scope,revision,"finance_v2_owner_refund_attention",validateRefundAttention);}
export function useOwnerAffiliateAttention(client,scope,revision){return useOwnerAttention(client,scope,revision,"finance_v2_owner_affiliate_attention",validateAffiliateAttention);}
