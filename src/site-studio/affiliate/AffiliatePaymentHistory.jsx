import React,{useEffect,useState} from "react";
const money=n=>new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR"}).format(Number(n||0)/100);
export default function AffiliatePaymentHistory({client,revision}){
 const [rows,setRows]=useState(null),[error,setError]=useState(false),[before,setBefore]=useState(null);
 useEffect(()=>{let active=true;setRows(null);setError(false);client.payoutHistory(before).then(r=>{if(active)setRows(r);},()=>{if(active)setError(true);});return()=>{active=false;};},[client,revision,before]);
 return <section><h3>Your withdrawal history</h3>{error?<p role="alert">History unavailable.</p>:rows===null?<p role="status">Loading history…</p>:rows.length===0?<p>No withdrawals on this page.</p>:rows.map(p=><div key={p.payout_id}><p>{money(p.amount_minor)} · {p.payout_status} · {new Date(p.requested_at).toLocaleDateString("en-IN")}</p>{p.paid_at&&<p>Paid {new Date(p.paid_at).toLocaleString("en-IN")} · {p.evidence_source==="owner_manual"?"Manually recorded":"Provider verified"} · Reference: {p.bank_reference}</p>}</div>)}{before&&<button onClick={()=>setBefore(null)}>First page</button>}{rows?.length===25&&<button onClick={()=>setBefore(rows.at(-1))}>Older withdrawals</button>}</section>;
}
