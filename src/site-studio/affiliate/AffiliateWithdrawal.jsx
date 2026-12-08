import React,{useEffect,useRef,useState} from "react";
import AffiliateManualDestination from "./AffiliateManualDestination.jsx";
import AffiliatePaymentHistory from "./AffiliatePaymentHistory.jsx";
import AffiliateLiveCommissionHistory from "./AffiliateLiveCommissionHistory.jsx";
const money=v=>new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR"}).format(Number(v)/100);
export default function AffiliateWithdrawal({client}){
 const [section,setSection]=useState("withdraw");
 const [state,setState]=useState({loading:true,status:null,error:false}),[revision,setRevision]=useState(0),[confirm,setConfirm]=useState(false),[busy,setBusy]=useState(false),[receipt,setReceipt]=useState(null);
 const lock=useRef(false),detailRef=useRef(null);
 function openSection(id){setSection(id);setConfirm(false);requestAnimationFrame(()=>{detailRef.current?.focus({preventScroll:true});detailRef.current?.scrollIntoView({block:"nearest",behavior:"auto"});});}
 useEffect(()=>{let alive=true;setState({loading:true,status:null,error:false});client.withdrawalStatus().then(status=>{if(alive)setState({loading:false,status,error:false});},()=>{if(alive)setState({loading:false,status:null,error:true});});return()=>{alive=false;};},[client,revision]);
 async function request(){
 if(lock.current||!confirm||state.status?.request_enabled!==true)return;
 lock.current=true;setBusy(true);setConfirm(false);
 try{const id=await client.requestWithdrawal();setReceipt(id);}
 catch{setReceipt(null);setState({loading:false,status:null,error:true});}
 finally{lock.current=false;setBusy(false);setRevision(v=>v+1);}
 }
 const status=state.status;
 return <section className="bmw-affiliate-workspace"><article className="bmw-affiliate-hero"><small>AVAILABLE FOR WITHDRAWAL</small><strong className="bmw-affiliate-balance">{state.loading||state.error||!status?"—":money(status.available_minor)}</strong>{status&&!state.error&&!state.loading&&<><p>Minimum ₹500 · 15-day hold and payment clearance required.</p><progress max={50000} value={Math.min(50000,Number(status.available_minor))} aria-label="Progress toward withdrawal minimum"/></>}<button disabled={state.loading||busy} onClick={()=>openSection("withdraw")}>{status?.open_request_id?"View withdrawal":status?.request_enabled===true?"Withdraw earnings":status&&!status.destination_verified?"Set up payout account":"View withdrawal requirements"}</button></article><nav className="bmw-affiliate-tabs" aria-label="Affiliate payout sections">{[["withdraw","Withdraw"],["commissions","Commissions"],["history","Payments"]].map(([id,label])=><button key={id} aria-pressed={section===id} onClick={()=>openSection(id)}>{label}</button>)}</nav><div ref={detailRef} tabIndex={-1} className="bmw-affiliate-section-detail">{section==="withdraw"&&<article><h2>Withdrawals</h2><p>Minimum payout: ₹500. Requests are reviewed manually; submitting does not transfer money.</p>
 {receipt&&<p role="status">Withdrawal request recorded. Reference: {receipt}</p>}
 {state.loading?<p role="status">Checking available balance…</p>:state.error?<p role="alert">Withdrawal status unavailable. Check status before retrying.</p>:status?<><p>Currently cleared balance: <strong>{money(status.available_minor)}</strong></p>
 <p>Payout destination: {status.destination_verified===true?status.destination_label:"Not verified. Contact support to complete verification before requesting a withdrawal."}</p>
 {!status.open_request_id&&<AffiliateManualDestination client={client} onUpdated={()=>setRevision(v=>v+1)}/>}
 {status.open_request_id?<p role="status">Existing request: {status.open_request_status} · {money(status.open_request_minor)}</p>:status.request_enabled===true?<><label><input type="checkbox" checked={confirm} disabled={busy} onChange={e=>setConfirm(e.target.checked)}/> I understand this reserves my eligible earnings for manual review.</label><button type="button" disabled={busy||!confirm} onClick={request}>{busy?"Submitting…":"Request withdrawal"}</button></>:<p>Withdrawal not available. A verified payout destination and approved earnings meeting the current clearance and minimum-balance checks are required.</p>}</>:<p>Withdrawal unavailable.</p>}
 <button className="bmw-affiliate-secondary" type="button" disabled={busy||state.loading} onClick={()=>{setConfirm(false);setRevision(v=>v+1);}}>Refresh withdrawal status</button></article>}{section==="commissions"&&<AffiliateLiveCommissionHistory client={client} revision={revision}/>}{section==="history"&&<AffiliatePaymentHistory client={client} revision={revision}/>}</div></section>;
}
