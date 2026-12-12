import React,{useEffect,useRef,useState} from "react";
const statuses={new:"New",reviewing:"Reviewing",resolved:"Resolved",closed:"Closed"};
const categories={site_unavailable:"Website not loading",broken_link_or_button:"Broken link or button",display_or_layout:"Display or layout issue",form_or_enquiry:"Form or enquiry issue",other:"Something else"};
const uuid=v=>typeof v==="string"&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(v);
const valid=r=>uuid(r?.id)&&Object.hasOwn(statuses,r.status)&&Object.hasOwn(categories,r.category)&&typeof r.site_slug_snapshot==="string"&&typeof r.page_path==="string"&&Number.isFinite(Date.parse(r.created_at));
const nextStatuses={new:["reviewing","resolved","closed"],reviewing:["new","resolved","closed"],resolved:["reviewing"],closed:["reviewing"]};
const statusActions={new:"Mark new",reviewing:"Start or reopen review",resolved:"Mark resolved",closed:"Close report"};
export default function OwnerProblemReports({client,onQueueChange}){
 const [status,setStatus]=useState("all"),[category,setCategory]=useState("all"),[revision,setRevision]=useState(0),[rows,setRows]=useState(null),[error,setError]=useState(false),[selected,setSelected]=useState(null),[detail,setDetail]=useState(null),[detailError,setDetailError]=useState(false);
 const [saving,setSaving]=useState(false),[actionError,setActionError]=useState(""),[actionNotice,setActionNotice]=useState("");
 const saveLock=useRef(false),mounted=useRef(false);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;};},[]);
 useEffect(()=>{let active=true;const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),10000);setRows(null);setError(false);setSelected(null);setDetail(null);
 (async()=>{try{const r=await client.rpc("list_platform_problem_reports",{p_status:status==="all"?null:status,p_category:category==="all"?null:category,p_limit:50,p_before:null}).abortSignal(controller.signal);if(r.error||!Array.isArray(r.data)||r.data.length>50||r.data.some(x=>!valid(x)))throw Error();if(active)setRows(r.data);}catch{if(active)setError(true);}finally{clearTimeout(timer);}})();return()=>{active=false;clearTimeout(timer);controller.abort();};},[client,status,category,revision]);
 useEffect(()=>{if(!selected)return;let active=true;const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),10000);setDetail(null);setDetailError(false);
 (async()=>{try{const r=await client.rpc("get_platform_problem_report",{p_report_id:selected}).abortSignal(controller.signal);const d=r.data?.[0];if(r.error||!Array.isArray(r.data)||r.data.length!==1||!valid(d)||d.id!==selected||typeof d.description!=="string")throw Error();if(active)setDetail(d);}catch{if(active)setDetailError(true);}finally{clearTimeout(timer);}})();return()=>{active=false;clearTimeout(timer);controller.abort();};},[client,selected]);
 async function updateStatus(next){
  if(saveLock.current||actionError||detail?.id!==selected||!nextStatuses[detail?.status]?.includes(next))return;
  const reportId=selected;saveLock.current=true;setSaving(true);setActionError("");setActionNotice("");
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),10000);
  try{
   const r=await client.rpc("update_platform_problem_report_status",{p_report_id:reportId,p_status:next}).abortSignal(controller.signal);
   const d=r.data?.[0];if(r.error||!Array.isArray(r.data)||r.data.length!==1||d?.report_id!==reportId||d.status!==next||!Number.isFinite(Date.parse(d.updated_at)))throw Error("unconfirmed");
   if(mounted.current){setActionNotice("Report status confirmed: "+statuses[next]+".");setRevision(v=>v+1);onQueueChange?.();}
  }catch{if(mounted.current)setActionError("Status change could not be confirmed. Refresh reports before trying again.");}
  finally{clearTimeout(timer);saveLock.current=false;if(mounted.current)setSaving(false);}
 }
 return <section aria-label="Private website problem reports" className="bhavishya-problem-inbox">
  <p>Manage existing private report records. Public report intake has not been verified or activated by this interface.</p>
  <div className="bhavishya-support-toolbar"><label>Status<select disabled={saving} value={status} onChange={e=>setStatus(e.target.value)}><option value="all">All statuses</option>{Object.entries(statuses).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label><label>Category<select disabled={saving} value={category} onChange={e=>setCategory(e.target.value)}><option value="all">All categories</option>{Object.entries(categories).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label><button type="button" className="bhavishya-secondary" disabled={saving} onClick={()=>{setActionError("");setActionNotice("");setRevision(v=>v+1);onQueueChange?.();}}>Refresh reports</button></div>
  {actionNotice&&<p role="status" className="bhavishya-success">{actionNotice}</p>}{actionError&&<p role="alert" className="bhavishya-notification-error">{actionError}</p>}
  {error?<p role="alert">Report inbox unavailable. Confirm your owner account and retry.</p>:rows===null?<p role="status">Checking stored reports…</p>:rows.length===0?<div className="bhavishya-report-empty"><h2>No stored reports in this view</h2><p>No matching records were returned by the private database.</p></div>:<div className="bhavishya-support-layout"><div className="bhavishya-support-list" aria-label="Stored reports"><p>Latest {rows.length} reports{rows.length===50?" · older records may exist":""}</p>{rows.map(r=><button type="button" key={r.id} disabled={saving} className={selected===r.id?"is-selected":""} onClick={()=>setSelected(r.id)}><strong>{categories[r.category]}</strong><span>{r.site_slug_snapshot}</span><small>{statuses[r.status]} · {new Date(r.created_at).toLocaleString("en-IN")}</small></button>)}</div><section className="bhavishya-support-detail" aria-label="Selected report">{!selected?<p>Select a report.</p>:detailError?<p role="alert">Report detail unavailable. Refresh the list and retry.</p>:detail?.id!==selected?<p role="status">Loading selected report…</p>:<><h2>{categories[detail.category]}</h2><p>{detail.site_slug_snapshot} · {statuses[detail.status]}</p><p className="bhavishya-report-path">{detail.page_path}</p><p className="bhavishya-support-message">{detail.description}</p><small>Contact: {detail.contact_email||"Not provided"}</small><div className="bhavishya-notification-actions" aria-label="Report status actions">{nextStatuses[detail.status].map(next=><button key={next} type="button" className="bhavishya-secondary" disabled={saving||!!actionError} onClick={()=>void updateStatus(next)}>{statusActions[next]}</button>)}</div>{saving&&<p role="status">Saving status…</p>}</>}</section></div>}
 </section>;
}
