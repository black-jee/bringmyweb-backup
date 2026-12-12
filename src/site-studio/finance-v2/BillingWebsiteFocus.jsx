import React,{useState,useEffect} from "react";
import {selectedBillingSite} from "./billing-website-focus.js";
export default function BillingWebsiteFocus({sites,children}){
 const [requested,setRequested]=useState(null),[all,setAll]=useState(false),[attention,setAttention]=useState(0),[attentionRequest,setAttentionRequest]=useState(0);
 const selected=selectedBillingSite(sites,requested);
 useEffect(()=>{if(requested!==selected)setRequested(selected);},[requested,selected]);
 const selectSite=id=>{if(sites.some(s=>s.id===id)){setRequested(id);setAll(false);}};
 const viewAttention=()=>{setAll(true);setAttentionRequest(n=>n+1);const target=document.getElementById("billing-payment-activity");target?.focus({preventScroll:true});target?.scrollIntoView({block:"start"});};
 return <>{attention>0&&<section className="bmw-billing-global-attention" aria-label="Payments needing attention"><div><strong>{attention} {attention===1?"payment needs":"payments need"} attention</strong><p>Across your loaded payment records. Check before paying again.</p></div><button type="button" className="studio-secondary" onClick={viewAttention}>Check payments</button></section>}
 {children({selected,selectSite,scope:all||!selected?"all":selected,setAll,onAttention:setAttention,attentionRequest})}</>;
}
