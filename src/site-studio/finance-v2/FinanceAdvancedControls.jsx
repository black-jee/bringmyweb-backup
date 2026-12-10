import React,{useEffect,useState} from "react";
import FinanceAffiliateRateManager from "./FinanceAffiliateRateManager.jsx";
import FinancePersonalOfferManager from "./FinancePersonalOfferManager.jsx";
import FinanceCommissionReview from "./FinanceCommissionReview.jsx";

export default function FinanceAdvancedControls({client}){
 const [state,setState]=useState(null),[error,setError]=useState(false),[refresh,setRefresh]=useState(0),[tab,setTab]=useState("status");
 useEffect(()=>{let active=true;const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12000);setState(null);setError(false);
 (async()=>{try{const {data,error}=await client.rpc("finance_v2_owner_release_status").abortSignal(controller.signal);
 if(error||data?.target!=="Testing001"||!Number.isInteger(data.catalogue_plans)||data.catalogue_plans<0||["enabled","provider_ready","fulfillment_ready","cutover_ready","pilot_selected","legacy_new_orders_retired","personal_offers","personal_rates","payouts_ready"].some(k=>typeof data[k]!=="boolean"))throw Error();
 if(active)setState(data);}catch{if(active)setError(true);}finally{clearTimeout(timer);}})();
 return()=>{active=false;clearTimeout(timer);controller.abort();};},[client,refresh]);
 const ready=state&&state.enabled&&state.provider_ready&&state.fulfillment_ready&&state.cutover_ready&&state.pilot_selected&&Date.parse(state.pilot_until)>Date.now();
 return <section className="bmw-money-owner" aria-label="Advanced financial controls"><header><h2>Financial release &amp; advanced offers</h2><p>Testing001 only. Saving a price, discount or commission does not activate checkout or authorize a payout.</p></header>
 <div className="bmw-money-owner-nav"><button type="button" onClick={()=>setTab("status")} aria-pressed={tab==="status"}>Release status</button>{state?.personal_offers&&<button type="button" onClick={()=>setTab("offers")} aria-pressed={tab==="offers"}>Personal discounts</button>}{state?.personal_rates&&<button type="button" onClick={()=>setTab("rates")} aria-pressed={tab==="rates"}>Personal commissions</button>}{state?.commission_cost_review===true&&<button type="button" onClick={()=>setTab("costs")} aria-pressed={tab==="costs"}>Commission review</button>}<button type="button" onClick={()=>{setTab("status");setRefresh(v=>v+1);}}>Refresh status</button></div>
 {error?<p role="alert">Financial module status could not be verified. Advanced controls remain hidden.</p>:!state?<p role="status">Checking installed financial modules…</p>:tab==="offers"&&state.personal_offers?<FinancePersonalOfferManager client={client}/>:tab==="rates"&&state.personal_rates?<FinanceAffiliateRateManager client={client}/>:tab==="costs"&&state.commission_cost_review===true?<FinanceCommissionReview client={client}/>:<article className="bhavishya-review-card"><h3>Test checkout release</h3><p>Database pilot: <strong>{ready?"Eligible pilot configured":"Closed or incomplete"}</strong></p><p>Provider database gate: {state.provider_ready?"Ready":"Closed"} · Fulfillment: {state.fulfillment_ready?"Ready":"Closed"}</p><p>Designated pilot: {state.pilot_selected?"Selected":"Not selected"}</p><p>Legacy checkout retirement: {state.legacy_new_orders_retired?"Retired":"Not retired"}</p><p>Personal offers: {state.personal_offers?"Installed":"Unavailable"} · Personal commissions: {state.personal_rates?"Installed":"Unavailable"}</p><p>Commission payouts: {state.payouts_ready?"Available":"Not enabled"}</p><p>Verify the actual Razorpay connection separately above. This read-only status cannot enable payment submission.</p></article>}
 </section>;
}
