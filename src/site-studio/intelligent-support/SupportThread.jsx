import React,{useEffect,useId,useRef,useState} from "react";
import {isClosed,validateThread,validateReply,replyIntent,mergeThreadMessages,validateActivity,prepareReplyRequest,clearReplyRequest} from "./support-thread-model.js";
import "./support-thread.css";
import {INTELLIGENCE_ENABLED} from "./support-intelligence-model.js";
import SupportResolution from "./SupportResolution.jsx";
export function SupportThread({client,ticketId,accountId,owner=false,statusHint,onConfirmed}){
 const field=useId();
 const [page,setPage]=useState(null),[draft,setDraft]=useState(""),[readError,setReadError]=useState(""),[sendError,setSendError]=useState(""),[notice,setNotice]=useState(""),[reading,setReading]=useState(true),[sending,setSending]=useState(false);
 const active=useRef(false),sequence=useRef(0),locked=useRef(false);
 async function read(before=null){
  const request=++sequence.current;setReading(true);setReadError("");
  try{const r=await client.rpc("read_support_thread",{p_ticket:ticketId,p_as_owner:owner,p_before:before});if(r.error)throw r.error;
   const result=validateThread(r.data,ticketId);
   if(active.current&&sequence.current===request)setPage(previous=>before&&previous?{...result,messages:mergeThreadMessages(result.messages,previous.messages)}:result);
  }catch{if(active.current&&sequence.current===request){setPage(null);setReadError("Conversation unavailable. Older refund-linked requests and disabled support features use the existing support workflow.");}}
  finally{if(active.current&&sequence.current===request)setReading(false);}
 }
 useEffect(()=>{active.current=true;void read();return()=>{active.current=false;sequence.current++;};},[client,ticketId,accountId,owner,statusHint]);
 const intent=page?replyIntent(page.status,owner,draft):null;
 async function send(event){
  event.preventDefault();if(locked.current||reading||readError||!intent)return;
  locked.current=true;setSending(true);setNotice("");setSendError("");
  let confirmed=false;
  try{
   const request=await prepareReplyRequest(accountId,ticketId,owner,intent,globalThis.crypto,window.sessionStorage);
   const r=await client.rpc("send_support_thread_message",{p_ticket:ticketId,p_as_owner:owner,p_request_key:request.key,p_body:intent.body,p_reopen:request.reopen});
   if(r.error)throw r.error;
   const result=validateReply(r.data,ticketId);confirmed=true;
   try{clearReplyRequest(window.sessionStorage,request);}catch{}
   if(active.current){setDraft("");setNotice("Reply sent.");setPage(p=>p?{...p,status:result.status}:p);onConfirmed?.(result);await read();}
  }catch(e){if(active.current&&!confirmed){const msg=String(e?.message||"");setSendError(msg.includes("support_thread_rate_limited")?"Reply limit reached. Please try again later.":msg.includes("support_thread_status_changed")||msg.includes("support_thread_reopen_required")?"Ticket status changed. Refresh the conversation before continuing.":"Reply could not be confirmed. Refresh or retry the same message; do not send a duplicate.");} }
  finally{locked.current=false;if(active.current)setSending(false);}
 }
 return <section className="bmw-support-thread" aria-label="Customer-visible conversation">
  <header><div><h3>{owner?"Reply to customer":"Conversation"}</h3><p>{owner?"Messages here are visible to the customer. Internal notes remain separate.":"Private messages between you and the BringMyWeb support team."}</p></div><button type="button" disabled={reading||sending} onClick={()=>void read()}>Refresh</button></header>
  {readError&&<p role="alert">{readError}</p>}{reading&&<p role="status">Loading conversation…</p>}
  {page&&<><p className="bmw-thread-status">Request status: {page.status.replaceAll("_"," ")}</p>
   {!owner&&<article className="bmw-thread-message"><strong>Your original request</strong><p>{page.original}</p><time>{new Date(page.original_at).toLocaleString()}</time></article>}
   {page.next_before&&<button type="button" disabled={reading||sending} onClick={()=>void read(page.next_before)}>Load older replies</button>}
   <div className="bmw-thread-messages">{page.messages.map(m=><article key={m.id} className={"bmw-thread-message is-"+m.sender}><strong>{m.sender==="owner"?"BringMyWeb team":owner?"Customer":"You"}</strong><p>{m.body}</p><time>{new Date(m.created_at).toLocaleString()}</time></article>)}</div>
   {!page.messages.length&&!reading&&<p>No replies yet.</p>}
   {!owner&&INTELLIGENCE_ENABLED&&<SupportResolution key={accountId+":"+ticketId+":"+page.status+":"+(page.resolution_at||"none")} client={client} ticketId={ticketId} status={page.status} disabled={sending||reading}/> }
   {owner&&isClosed(page.status)?<p>Use the existing ticket status control to reopen before replying.</p>:<form onSubmit={send}>
    <label htmlFor={field}>{owner?"Customer-visible reply":isClosed(page.status)?"Message to reopen request":"Your reply"}</label>
    <textarea id={field} rows={3} maxLength={4000} value={draft} onChange={e=>setDraft(e.target.value)} disabled={sending}/>
    <small>Do not include passwords, verification codes or card details.</small>
    <button type="submit" disabled={!intent||sending||reading||!!readError}>{sending?"Sending…":intent?.reopen?"Reopen and send reply":"Send reply"}</button>
   </form>}
  </>}
  {sendError&&<p role="alert">{sendError}</p>}{notice&&<p role="status">{notice}</p>}
 </section>;
}
export function SupportActivity({client,accountId,onOpen,disabled=false}){
 const [rows,setRows]=useState(null),[error,setError]=useState(""),[refresh,setRefresh]=useState(0),[loading,setLoading]=useState(true);
 useEffect(()=>{let active=true,inFlight=false;async function load(){if(inFlight)return;inFlight=true;setLoading(true);try{const r=await client.rpc("list_support_thread_activity");if(r.error)throw r.error;const data=validateActivity(r.data);if(active){setRows(data);setError("");}}catch{if(active){setRows(null);setError("Conversation activity is temporarily unavailable.");}}finally{inFlight=false;if(active)setLoading(false);}}void load();const timer=setInterval(load,30000);return()=>{active=false;clearInterval(timer);};},[client,accountId,refresh]);
 return <section className="bmw-support-thread" aria-label="Recent conversation activity"><header><div><h3>Recent conversation activity</h3><p>Up to 30 recently active requests. This is not an unread count.</p></div><button type="button" disabled={loading} onClick={()=>setRefresh(v=>v+1)}>Refresh</button></header>
 {loading&&<p role="status">Checking replies…</p>}{error&&<p role="alert">{error}</p>}{rows?.length===0&&!loading&&<p>No replies yet.</p>}
 {rows?.map(r=><button key={r.ticket_id} type="button" className="bmw-thread-activity" disabled={disabled} onClick={()=>onOpen(r.ticket_id)}><strong>{r.subject}</strong><span>{r.last_sender==="customer"?"Latest reply from customer":"Latest reply from team"} · {r.status.replaceAll("_"," ")}</span><small>{new Date(r.last_message_at).toLocaleString()}</small></button>)}</section>;
}
