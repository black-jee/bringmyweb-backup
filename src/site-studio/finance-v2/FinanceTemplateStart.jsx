import React,{useEffect,useState} from "react";
import "./finance-v2-publish.css";
const money=n=>(n/100).toLocaleString("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:2});
export default function FinanceTemplateStart({client,packageId,templateName,busy,error,onBack,onContinue}){
 const [plans,setPlans]=useState(null),[unavailable,setUnavailable]=useState(false);
 useEffect(()=>{let active=true;setPlans(null);setUnavailable(false);
 client.rpc("finance_v2_catalogue",{p_package:packageId}).then(r=>{if(r.error||r.data?.package_id!==packageId||r.data.currency!=="INR"||!Array.isArray(r.data.plans)||r.data.plans.some(p=>typeof p.label!=="string"||typeof p.id!=="string"||!Number.isSafeInteger(p.days)||p.days<1||!Number.isSafeInteger(p.amount_minor)||p.amount_minor<1000))throw Error("catalogue");if(active)setPlans(r.data.plans);}).catch(()=>{if(active)setUnavailable(true);});return()=>{active=false;};},[client,packageId]);
 return <section className="fv2-publish" aria-label="Start your website"><button className="studio-back" type="button" onClick={onBack} disabled={busy}>← Back to designs</button>
 <header><p className="fv2-kicker">{templateName}</p><h1>Create for free.</h1><p>Customize and save your website. Pay only when you're ready to publish.</p></header>
 <div className="fv2-card"><h2>Start editing today</h2><p>Customize your layout, colours, content and images. Preview your private draft for free.</p><button className="studio-primary" type="button" disabled={busy} aria-busy={busy} onClick={onContinue}>{busy?"Preparing your private draft…":"Start editing for free"}</button><p className="fv2-footnote">No payment or plan commitment required.</p></div>
 <details className="fv2-card"><summary>Publishing prices</summary>{unavailable?<p>Pricing is temporarily unavailable. Check before publishing.</p>:plans===null?<p>Checking prices…</p>:plans.length===0?<p>Publishing plans have not been released.</p>:plans.map(p=><div className="fv2-total" key={p.id}><span>{p.label} · {p.days} days</span><strong>{money(p.amount_minor)}</strong></div>)}<p>Regular catalogue rates. Your exact eligible price is confirmed on the Publish page.</p></details>
 {error&&<p role="alert" className="studio-alert">{error}</p>}
 </section>;
}
