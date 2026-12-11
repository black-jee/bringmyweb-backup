import React,{useState} from "react";
import "./affiliate-dashboard.css";

const money=value=>new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR"}).format(Number(value||0)/100);
const count=value=>new Intl.NumberFormat("en-IN").format(Number(value||0));
export default function AffiliateDashboard({enabled=false,loading=false,error=null,summary=null,applicationPanel,onRetry,referralOrigin="",withdrawalPanel=null,testMode=false,identity=null,financeV2=false,financeEarnings=null}){
 const [copyStatus,setCopyStatus]=useState("");
 const [showIdentity,setShowIdentity]=useState(false);
 if(!enabled)return null;
 const active=summary?.affiliate_status==="active";
 let link="";
 if(active&&/^[A-Z0-9]{12,32}$/.test(summary.referral_code||"")){
  try{const url=new URL(referralOrigin);if(url.protocol==="https:"){url.pathname="/";url.search="";url.hash="";url.searchParams.set("ref",summary.referral_code);link=url.toString();}}catch{}
 }
 async function copy(){try{await navigator.clipboard.writeText(link);setCopyStatus("Referral link copied.");}catch{setCopyStatus("Copy the link manually.");}}
 async function share(){if(typeof navigator.share!=="function"){await copy();return;}try{await navigator.share({title:"BringMyWeb",text:"Build your website with BringMyWeb",url:link});}catch(e){if(e?.name!=="AbortError")await copy();}}
 return <section className="bmw-affiliate bmw-affiliate-customer" aria-label="Affiliate dashboard">
  <header className="bmw-affiliate-heading"><div><small>BRINGMYWEB PARTNERS</small><h1>Affiliate Program</h1><p>Refer a business and earn commission on its first eligible purchase.</p></div>{onRetry&&<button type="button" className="bmw-affiliate-secondary" onClick={onRetry} disabled={loading}>Refresh</button>}</header>
  {testMode?<p className="bmw-affiliate-test-note" role="status">Test Mode · Existing verified test purchases and test-only records. {financeV2?"New plan commissions are shown separately.":"New commercial plan accounting is not yet released."} No real money.</p>:import.meta.env.VITE_SITE_AFFILIATE_ENROLLMENT_PREVIEW === "true" && <p role="status">Testing preview only. Applications are for testing; no real earnings or payouts are created.</p>}
  {loading?<p role="status">Loading your affiliate account…</p>:error?<div role="alert"><p>We could not load your affiliate account.</p>{onRetry&&<button onClick={onRetry}>Try again</button>}</div>:!summary?<article className="bmw-affiliate-hero"><small>FREE TO JOIN</small><h2>Turn referrals into earnings.</h2><p>Share your personal referral link after approval. {financeV2?"Earn the applicable commission on a new customer’s first eligible paid plan.":"Earn 20% of an eligible customer’s first paid plan."}</p>{!financeV2&&<div className="bmw-affiliate-plan-grid"><div><span>Standard rate</span><strong>20%</strong></div><div><span>Per ₹100 eligible payment (example)</span><strong>₹20</strong></div><div><span>Renewal commission</span><strong>₹0</strong></div></div>}<p>{financeV2?"The applicable plan or personal rate is fixed before payment. Commission is based on the verified amount after tax and payment fees. Real withdrawals are not enabled.":"Commission is calculated from the eligible actual payment, not a fixed plan-price list. New commercial plan earnings are not yet released. Proposed production withdrawals: ₹500 minimum, 15-day hold, manual review."}</p>{applicationPanel}</article>:<>
   <div className="bmw-affiliate-status" role="status" data-state={summary.affiliate_status}>{active?"Active partner":summary.affiliate_status==="pending"?"Application pending":summary.affiliate_status==="suspended"?"Account suspended":summary.affiliate_status}</div>
   {!active?<article><h2>{summary.affiliate_status==="pending"?"Application under review":"Affiliate access unavailable"}</h2><p>{summary.affiliate_status==="pending"?"Complete the required application. Your referral link and earnings dashboard appear only after owner approval.":"Contact support to review your account status."}</p>{summary.affiliate_status==="pending"&&applicationPanel}</article>:financeV2?null:withdrawalPanel||<article><h2>Withdrawals</h2><p>Minimum payout: ₹500. Withdrawals are not available yet.</p><button disabled>Request withdrawal</button></article>}
   {!testMode&&!financeV2&&<div className="bmw-affiliate-grid">
    {[[ "Pending earnings",money(summary.held_minor)],["Approved earnings",money(summary.approved_minor)],["Paid earnings",money(summary.paid_minor)],["Reversed earnings",money(summary.reversed_minor)],["Referrals",count(summary.referrals)],["Paid referrals",count(summary.paid_referrals)]].map(([label,value])=><article key={label}><h2>{label}</h2><strong>{value}</strong></article>)}
   </div>}
   {link&&<article className="bmw-affiliate-referral"><h2>Your referral link</h2><p>Share it with new customers. Your link identifies this affiliate account.</p><label className="bmw-affiliate-sr" htmlFor="bmw-affiliate-link">Referral link</label><input id="bmw-affiliate-link" readOnly value={link} onFocus={e=>e.currentTarget.select()}/><div className="bmw-affiliate-actions"><button onClick={copy}>Copy link</button><button className="bmw-affiliate-secondary" onClick={share}>Share link</button></div>{copyStatus&&<p role="status">{copyStatus}</p>}</article>}
  </>}
  {active&&financeEarnings}
  {active&&financeV2&&withdrawalPanel}
  {identity&&<article className="bmw-affiliate-identity"><div className="bmw-affiliate-heading"><div><small>YOUR ACCOUNT</small><h2>{identity.display_name||"Your account"}</h2><p>{identity.email||"Verified email unavailable"} · {identity.provider}</p></div><button className="bmw-affiliate-secondary" aria-expanded={showIdentity} onClick={()=>setShowIdentity(v=>!v)}>{showIdentity?"Hide details":"Details"}</button></div>{showIdentity&&<><small>Affiliate ID: {identity.affiliate_id}</small><p>Earnings belong to this account. Other sign-in accounts have separate balances.</p></>}</article>}
 </section>;
}
