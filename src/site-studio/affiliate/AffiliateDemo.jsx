import React,{useState} from "react";
import AffiliateDashboard from "./AffiliateDashboard.jsx";
const money=n=>new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR"}).format(n/100);
const initial={joined:false,active:false,earned:false,upi:"none",requested:false,reviewing:false,prepared:false,paid:false,requestedAt:null,paidAt:null};
export default function AffiliateDemo(){
 const [s,setS]=useState(initial),[role,setRole]=useState("customer"),[consent,setConsent]=useState(false);
 const update=next=>setS(old=>({...old,...next}));
 const amount=s.earned?72000:0;
 const summary=s.joined?{affiliate_status:s.active?"active":"pending",referral_code:null,referrals:s.earned?3:0,paid_referrals:s.earned?3:0,held_minor:0,approved_minor:s.paid?0:amount,paid_minor:s.paid?amount:0,reversed_minor:0}:null;
 const choose=r=>{setRole(r);setConsent(false);};
 return <section className="bmw-affiliate bmw-affiliate-demo" aria-label="Affiliate practice mode">
 <header><small>PREVIEW · PRACTICE MODE · NO REAL MONEY</small><h1>Try the affiliate journey</h1><p>All figures and recipient details below are fictional. Nothing is saved to the database, and no payment is sent. Do not use real UPI details. Refreshing the page resets practice mode.</p></header>
 <div className="bmw-affiliate-demo-controls"><button aria-pressed={role==="customer"} onClick={()=>choose("customer")}>Customer view</button><button aria-pressed={role==="owner"} onClick={()=>choose("owner")}>Owner view (sample)</button><button onClick={()=>{setS(initial);choose("customer");}}>Reset practice</button></div>
 {role==="customer"?<><AffiliateDashboard enabled summary={summary} onRegister={()=>update({joined:true})} withdrawalPanel={s.active?<article><h2>Sample withdrawals</h2><p>Minimum withdrawal ₹500 · Sample 15-day hold</p>{!s.earned?<button onClick={()=>update({earned:true})}>Simulate 3 eligible ₹1,200 purchases after hold</button>:<p>Sample cleared earnings: <strong>{money(s.paid||s.requested?0:amount)}</strong></p>}
 <h3>Sample payout account</h3><p>Fictional UPI: sample@demo.invalid · {s.upi}</p>{s.upi==="none"&&<button onClick={()=>update({upi:"pending"})}>Submit sample UPI for review</button>}{s.upi==="pending"&&<p>Switch to Owner view to approve the sample account.</p>}
 {s.earned&&s.upi==="approved"&&!s.requested&&!s.paid&&<button onClick={()=>update({requested:true,requestedAt:new Date().toISOString()})}>Request sample withdrawal</button>}
 {s.requested&&!s.paid&&<p role="status">Sample request: {s.reviewing?"under review":"pending"} · {money(amount)}</p>}
 <h3>Sample withdrawal history</h3>{s.requested?<p>{money(amount)} · {s.paid?"Paid (simulated)":s.reviewing?"Reviewing":"Requested"} · {new Date(s.requestedAt).toLocaleString("en-IN")}{s.paid&&" · DEMO-NOT-REAL"}</p>:<p>No sample withdrawals.</p>}</article>:null}/>{s.active&&<article><h2>Sample referral link</h2><p>DEMO-ONLY — not a real referral code. Three eligible purchases earn ₹720 at 20%.</p></article>}</>:<>
 <article><h2>Sample applications</h2>{s.joined&&!s.active?<><p>Sample affiliate · Pending</p><button onClick={()=>update({active:true})}>Approve sample affiliate</button></>:<p>No pending sample applications.</p>}</article>
 <article><h2>Sample UPI review</h2>{s.upi==="pending"?<><p>Sample affiliate · sample@demo.invalid</p><button onClick={()=>update({upi:"approved"})}>Approve fictional UPI account</button></>:<p>No pending sample accounts.</p>}</article>
 <article><h2>Affiliate payment desk — practice</h2><div className="bmw-affiliate-grid">{[["Open requests",s.requested&&!s.paid?1:0],["Reserved total",money(s.requested&&!s.paid?amount:0)],["Cleared, not prepared",money(s.requested&&!s.prepared&&!s.paid?amount:0)],["Paid total",money(s.paid?amount:0)]].map(([label,value])=><div key={label}><p>{label}</p><strong>{value}</strong></div>)}</div>
 <h3>Withdrawal requests</h3>{s.requested&&!s.paid?<div className="bmw-affiliate-payee"><p><strong>{money(amount)}</strong> · Sample affiliate</p><p>Fictional recipient: sample@demo.invalid</p><p>Requested {new Date(s.requestedAt).toLocaleString("en-IN")}</p>{!s.reviewing?<button onClick={()=>update({reviewing:true})}>Begin sample review</button>:!s.prepared?<button onClick={()=>update({prepared:true})}>Check sample eligibility</button>:<><p>Exact sample amount: {money(amount)}. Do not pay.</p><label><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)}/> I understand this is a fictional transfer.</label><button disabled={!consent} onClick={()=>{update({paid:true,paidAt:new Date().toISOString()});setConsent(false);}}>Simulate successful manual payment</button></>}</div>:<p>No open sample requests.</p>}
 <h3>Completed payments</h3>{s.paid?<p>Sample affiliate · {money(amount)} · {new Date(s.paidAt).toLocaleString("en-IN")} · DEMO-NOT-REAL</p>:<p>No completed sample payments.</p>}</article></>}
 </section>;
}
