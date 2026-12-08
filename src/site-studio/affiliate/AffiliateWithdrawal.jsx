import React,{useEffect,useRef,useState} from "react";
import AffiliateManualDestination from "./AffiliateManualDestination.jsx";
import AffiliatePaymentHistory from "./AffiliatePaymentHistory.jsx";
const money=v=>new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR"}).format(Number(v)/100);
export default function AffiliateWithdrawal({client}){
 const [state,setState]=useState({loading:true,status:null,error:false}),[revision,setRevision]=useState(0),[confirm,setConfirm]=useState(false),[busy,setBusy]=useState(false),[receipt,setReceipt]=useState(null);
 const lock=useRef(false);
 useEffect(()=>{let alive=true;setState({loading:true,status:null,error:false});client.withdrawalStatus().then(status=>{if(alive)setState({loading:false,status,error:false});},()=>{if(alive)setState({loading:false,status:null,error:true});});return()=>{alive=false;};},[client,revision]);
 async function request(){
 if(lock.current||!confirm||state.status?.request_enabled!==true)return;
 lock.current=true;setBusy(true);setConfirm(false);
 try{const id=await client.requestWithdrawal();setReceipt(id);}
 catch{setReceipt(null);setState({loading:false,status:null,error:true});}
 finally{lock.current=false;setBusy(false);setRevision(v=>v+1);}
 }
 const status=state.status;
 return <article><h2>Withdrawals</h2><p>Minimum payout: ₹500. Requests are reviewed manually; submitting does not transfer money.</p>
 {receipt&&<p role="status">Withdrawal request recorded. Reference: {receipt}</p>}
 {state.loading?<p role="status">Checking available balance…</p>:state.error?<p role="alert">Withdrawal status unavailable. Check status before retrying.</p>:status?<><p>Currently cleared balance: <strong>{money(status.available_minor)}</strong></p>
 <p>Payout destination: {status.destination_verified===true?status.destination_label:"Not verified. Contact support to complete verification before requesting a withdrawal."}</p>
 {!status.open_request_id&&<AffiliateManualDestination client={client} onUpdated={()=>setRevision(v=>v+1)}/>}
 {status.open_request_id?<p role="status">Existing request: {status.open_request_status} · {money(status.open_request_minor)}</p>:status.request_enabled===true?<><label><input type="checkbox" checked={confirm} disabled={busy} onChange={e=>setConfirm(e.target.checked)}/> I understand this reserves my eligible earnings for manual review.</label><button type="button" disabled={busy||!confirm} onClick={request}>{busy?"Submitting…":"Request withdrawal"}</button></>:<p>Withdrawal not available. A verified payout destination and approved earnings meeting the current clearance and minimum-balance checks are required.</p>}</>:<p>Withdrawal unavailable.</p>}
 <button type="button" disabled={busy||state.loading} onClick={()=>{setConfirm(false);setRevision(v=>v+1);}}>Refresh withdrawal status</button><AffiliatePaymentHistory client={client} revision={revision}/></article>;
}
