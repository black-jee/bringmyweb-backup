import React,{useEffect,useRef,useState} from "react";
const money=v=>new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR"}).format(Number(v)/100);
export default function AffiliateCommissionReview({supabase,enabled=false}){
 const [rows,setRows]=useState([]),[loading,setLoading]=useState(true),[error,setError]=useState(false),[revision,setRevision]=useState(0),[selected,setSelected]=useState(null),[busy,setBusy]=useState(false);
 const pending=useRef(false);
 useEffect(()=>{if(!enabled)return;let alive=true;setLoading(true);setError(false);setRows([]);setSelected(null);supabase.rpc("bmw_affiliate_owner_commissions",{p_limit:50}).then(({data,error})=>{if(!alive)return;if(error||!Array.isArray(data)){setError(true);}else{setRows(data);}setLoading(false);},()=>{if(alive){setError(true);setLoading(false);}});return()=>{alive=false;};},[supabase,enabled,revision]);
 async function approve(){
 if(!enabled||pending.current||!selected||!rows.some(r=>r.commission_id===selected&&r.can_approve===true))return;
 pending.current=true;setBusy(true);setError(false);
 try{
 const a=await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
 if(a.error||a.data?.currentLevel!=="aal2")throw Error("owner_mfa_required");
 const r=await supabase.rpc("bmw_affiliate_owner_approve_commission",{p_id:selected});
 if(r.error||r.data!==true)throw Error("commission_not_cleared");
 setSelected(null);setRevision(v=>v+1);
 }catch{setError(true);}
 finally{pending.current=false;setBusy(false);}
 }
 if(!enabled)return null;
 return <article><h2>Commission review</h2><p>Eligible commissions require verified payment clearance and the 15-day hold. Approval does not send money.</p>
 <button type="button" disabled={busy||loading} onClick={()=>setRevision(v=>v+1)}>Refresh commissions</button>
 {error&&<p role="alert">Unable to complete commission review. Refresh and check the current clearance.</p>}
 {loading?<p role="status">Loading commissions…</p>:rows.length===0?<p>No held commissions.</p>:rows.map(r=><div key={r.commission_id}><p>{money(r.amount_minor)} · Eligible after {new Date(r.eligible_after).toLocaleDateString("en-IN")} · {r.can_approve===true?"Cleared for review":"Not cleared"}</p><button type="button" disabled={busy||r.can_approve!==true} onClick={()=>setSelected(r.commission_id)}>Review commission</button></div>)}
 {selected&&<div><p>Approve this cleared commission? The server will recheck eligibility before recording approval.</p><button type="button" disabled={busy} onClick={approve}>Confirm approval</button><button type="button" disabled={busy} onClick={()=>setSelected(null)}>Cancel</button></div>}
 </article>;
}
