import React,{useEffect,useRef,useState} from "react";
import {rupeesToMinor} from "./flex-publish-client.js";
const money=v=>(v/100).toLocaleString("en-IN",{style:"currency",currency:"INR"});
const name=id=>({"tpl_biostudio_v1":"BioStudio","tpl_skillbridge_education_v1":"My SkillBridge"}[id]||id);
function validRows(data){if(!Array.isArray(data)||data.some(r=>!r||typeof r.package_id!=="string"||!r.package_id||!Number.isSafeInteger(r.revision)||r.revision<1||!Number.isSafeInteger(r.amount_minor)||r.amount_minor<1000||r.amount_minor>10000000)||new Set(data.map(r=>r.package_id)).size!==data.length)throw Error("Invalid monthly catalogue");return data;}
export default function OwnerMonthlyPrices({client}){
 const [rows,setRows]=useState(null),[error,setError]=useState(""),[message,setMessage]=useState(""),[busy,setBusy]=useState(false),[refresh,setRefresh]=useState(0);
 const lock=useRef(false),alive=useRef(false);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
 useEffect(()=>{let current=true;setRows(null);
  client.rpc("commercial_test_owner_monthly_prices").then(r=>{if(r.error)throw Error();const next=validRows(r.data);if(current)setRows(next);}).catch(()=>{if(current)setError("Monthly catalogue unavailable. Check backend installation and your verified owner session.");});
  return()=>{current=false;};},[client,refresh]);
 async function save(e,row){e.preventDefault();if(lock.current||!rows)return;
  const f=new FormData(e.currentTarget),reason=String(f.get("reason")||"").trim();let amount;
  try{amount=rupeesToMinor(String(f.get("amount")||""));if(!Number.isSafeInteger(amount)||amount<1000||amount>10000000||reason.length<8||reason.length>500)throw Error();}catch{setError("Enter an exact amount between ₹10 and ₹1,00,000 and an internal reason (8–500 characters).");return;}
  lock.current=true;setBusy(true);setError("");setMessage("");
  try{const r=await client.rpc("commercial_test_owner_revise_monthly",{p_package:row.package_id,p_revision:row.revision,p_amount_minor:amount,p_reason:reason});
   if(r.error||!Number.isSafeInteger(r.data)||![row.revision,row.revision+1].includes(r.data))throw Error(r.error?.message||"Unconfirmed");
   if(alive.current)setMessage(r.data===row.revision?"No price change was required.":"New monthly price revision saved. Submitted orders retain their original amounts.");
  }catch(e){if(alive.current)setError(/monthly_catalog_changed/.test(e.message)?"Another revision has been saved. Review the refreshed price before retrying.":"The revision could not be confirmed. Refresh before retrying.");}
  finally{lock.current=false;if(alive.current){setBusy(false);setRefresh(v=>v+1);}}
 }
 return <section aria-label="Monthly plan pricing" className="bhavishya-review-card">
  <div className="bhavishya-section-heading"><div><p className="bhavishya-kicker">MONTHLY CATALOGUE</p><h2>Monthly publishing prices</h2><p>Manage the regular 30-day price independently from Flex. Changes apply to new quotes and future renewals; saved orders and purchased time are protected.</p></div></div>
  <p>Test Mode catalogue only. Changing a price does not enable checkout or create a timed promotion. Review fees and margins before release.</p>
  <button className="bhavishya-secondary" type="button" disabled={busy} onClick={()=>{setError("");setRefresh(v=>v+1);}}>Refresh monthly prices</button>
  {error&&<p role="alert">{error}</p>}{message&&<p role="status">{message}</p>}
  {!rows&&!error&&<p role="status">Checking monthly catalogue…</p>}{rows?.length===0&&<p>No registered monthly plans.</p>}
  {rows?.map(row=><form key={row.package_id+":"+row.revision} onSubmit={e=>save(e,row)} className="bhavishya-review-card">
   <h3>{name(row.package_id)}</h3><p>{money(row.amount_minor)} / 30 days · Revision {row.revision}</p>
   <label>New regular monthly price (₹)<input name="amount" type="number" min="10" max="100000" step=".01" required disabled={busy} defaultValue={row.amount_minor/100}/></label>
   <label>Internal reason<input name="reason" minLength="8" maxLength="500" required disabled={busy}/></label>
   <button className="bhavishya-primary" disabled={busy}>{busy?"Saving…":"Save monthly price revision"}</button>
  </form>)}
 </section>;
}
