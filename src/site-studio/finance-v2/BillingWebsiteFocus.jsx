import React,{useState,useEffect} from "react";
import {ChevronRight} from "lucide-react";
import {selectedBillingSite} from "./billing-website-focus.js";
export default function BillingWebsiteFocus({sites,children,publishingPass=false,recoveryOnly=false}){
 const [requested,setRequested]=useState(null),[all,setAll]=useState(false),[attention,setAttention]=useState(0),[attentionRequest,setAttentionRequest]=useState(0);
 const [view,setView]=useState(""),[passScope,setPassScope]=useState("all"),[tabRequest,setTabRequest]=useState({tab:"payments",sequence:0}),[legacyAttention,setLegacyAttention]=useState(0),[historyUnavailable,setHistoryUnavailable]=useState(false);
 const selected=selectedBillingSite(sites,requested);
 useEffect(()=>{if(requested!==selected)setRequested(selected);},[requested,selected]);
 const selectSite=id=>{if(sites.some(s=>s.id===id)){setRequested(id);setAll(false);}};
 const openPayment=(id="all",tab="payments")=>{setPassScope(id);setView("transactions");setTabRequest(prev=>({tab,sequence:prev.sequence+1}));};
 useEffect(()=>{if(!publishingPass||!view||recoveryOnly)return;const node=document.getElementById(view==="transactions"?"billing-payment-activity":view==="identity"?"billing-profile-panel":"billing-legacy-panel");if(view==="legacy"){const details=node?.querySelector("details");if(details)details.open=true;}node?.focus({preventScroll:true});node?.scrollIntoView({block:"start"});},[publishingPass,view,tabRequest.sequence,recoveryOnly]);
 const viewAttention=()=>{if(publishingPass){openPayment();return;}setAll(true);setAttentionRequest(n=>n+1);const target=document.getElementById("billing-payment-activity");target?.focus({preventScroll:true});target?.scrollIntoView({block:"start"});};
 return <>{!recoveryOnly&&attention>0&&<section className="bmw-billing-global-attention" aria-label="Payments needing attention"><div><strong>{attention} {attention===1?"payment needs":"payments need"} attention</strong><p>Across your loaded payment records. Check before paying again.</p></div><button type="button" className="studio-secondary" onClick={viewAttention}>Check payments {publishingPass&&<ChevronRight size={16} aria-hidden="true"/>}</button></section>}
 {publishingPass&&!recoveryOnly&&historyUnavailable&&<p role="status" className="bmw-pass-note">Payment history not confirmed. <button type="button" className="studio-secondary" onClick={()=>openPayment()}>Check payment history</button></p>}
 {publishingPass&&!recoveryOnly&&legacyAttention>0&&<section className="bmw-billing-global-attention"><div><strong>Earlier payments need attention</strong><p>Check earlier loaded orders before paying again.</p></div><button type="button" className="studio-secondary" onClick={()=>{setView("legacy");const node=document.getElementById("billing-legacy-panel"),details=node?.querySelector("details");if(details)details.open=true;node?.focus({preventScroll:true});node?.scrollIntoView({block:"start"});}}>Check earlier payments <ChevronRight size={16} aria-hidden="true"/></button></section>}
 {children({selected,selectSite,scope:publishingPass?passScope:all||!selected?"all":selected,setAll:publishingPass?()=>setPassScope("all"):setAll,onAttention:setAttention,attentionRequest,view,setView,openPayment,tabRequest,onLegacyAttention:setLegacyAttention,onHistoryUnavailable:setHistoryUnavailable})}</>;
}
