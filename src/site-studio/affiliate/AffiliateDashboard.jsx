import React,{useState} from "react";
import "./affiliate-dashboard.css";

const money=value=>new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR"}).format(Number(value||0)/100);
const count=value=>new Intl.NumberFormat("en-IN").format(Number(value||0));
export default function AffiliateDashboard({enabled=false,loading=false,error=null,summary=null,onRegister,onRetry,referralOrigin="",withdrawalPanel=null,testMode=false,identity=null}){
 const [copyStatus,setCopyStatus]=useState("");
 if(!enabled)return null;
 const active=summary?.affiliate_status==="active";
 let link="";
 if(active&&/^[A-Z0-9]{12,32}$/.test(summary.referral_code||"")){
  try{const url=new URL(referralOrigin);if(url.protocol==="https:"){url.pathname="/";url.search="";url.hash="";url.searchParams.set("ref",summary.referral_code);link=url.toString();}}catch{}
 }
 async function copy(){try{await navigator.clipboard.writeText(link);setCopyStatus("Referral link copied.");}catch{setCopyStatus("Copy the link manually.");}}
 return <section className="bmw-affiliate" aria-label="Affiliate dashboard">
  <header><small>BRINGMYWEB PARTNERS</small><h1>Affiliate dashboard</h1><p>Help businesses get online and earn from eligible referrals.</p></header>
  {testMode?<p className="bmw-affiliate-test-note" role="status">Test Mode · Real verified Razorpay test purchases, test-only earnings and withdrawals. No real money.</p>:import.meta.env.VITE_SITE_AFFILIATE_ENROLLMENT_PREVIEW === "true" && <p role="status">Testing preview only. Applications are for testing; no real earnings or payouts are created.</p>}
  {identity&&<article className="bmw-affiliate-identity"><h2>Signed-in affiliate</h2><strong>{identity.display_name||"Your account"}</strong><p>{identity.email||"Verified email unavailable"} · {identity.provider}</p><small>Affiliate ID: {identity.affiliate_id}</small><p>Use this same account to see your earnings. Different login accounts have separate balances.</p></article>}
  {loading?<p role="status">Loading your affiliate account…</p>:error?<div role="alert"><p>We could not load your affiliate account.</p>{onRetry&&<button onClick={onRetry}>Try again</button>}</div>:!summary?<article><h2>Become a partner</h2><p>Free to join. Earn 20% on eligible first purchases, subject to program rules.</p><button disabled={!onRegister} onClick={onRegister}>Apply to join</button></article>:<>
   <p role="status">Account status: {summary.affiliate_status}</p>
   {!testMode&&<div className="bmw-affiliate-grid">
    {[[ "Pending earnings",money(summary.held_minor)],["Approved earnings",money(summary.approved_minor)],["Paid earnings",money(summary.paid_minor)],["Reversed earnings",money(summary.reversed_minor)],["Referrals",count(summary.referrals)],["Paid referrals",count(summary.paid_referrals)]].map(([label,value])=><article key={label}><h2>{label}</h2><strong>{value}</strong></article>)}
   </div>}
   {link&&<article><h2>Your referral link</h2><label htmlFor="bmw-affiliate-link">Share this link</label><input id="bmw-affiliate-link" readOnly value={link} onFocus={e=>e.currentTarget.select()}/><button onClick={copy}>Copy link</button><p role="status">{copyStatus}</p></article>}
   {testMode&&!active?<article><h2>Application under review</h2><p>Your referral link and earnings dashboard appear after the owner approves your application.</p></article>:withdrawalPanel||<article><h2>Withdrawals</h2><p>Minimum payout: ₹500. Withdrawals are not available yet.</p><button disabled>Request withdrawal</button></article>}
  </>}
 </section>;
}
