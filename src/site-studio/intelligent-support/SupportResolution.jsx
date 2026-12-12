import React,{useEffect,useRef,useState} from "react";
import {validateResolution} from "./support-intelligence-model.js";
export default function SupportResolution({client,ticketId,status,disabled=false}){
 const [state,setState]=useState(null),[notice,setNotice]=useState(""),[busy,setBusy]=useState(false),[refresh,setRefresh]=useState(0);const lock=useRef(false),active=useRef(false);
 useEffect(()=>{active.current=true;return()=>{active.current=false;};},[]);
 useEffect(()=>{let live=true;setState(null);setNotice("");if(!["closed","resolved"].includes(status))return;void (async()=>{try{const r=await client.rpc("support_resolution_state",{p_ticket:ticketId});if(r.error)throw r.error;const v=validateResolution(r.data,ticketId);if(live)setState(v);}catch{if(live)setNotice("Resolution confirmation unavailable.");}})();return()=>{live=false;};},[client,ticketId,status,refresh]);
 async function confirm(){if(lock.current||disabled||!state?.resolution_at||state.confirmed)return;lock.current=true;setBusy(true);try{const r=await client.rpc("confirm_support_resolution",{p_ticket:ticketId,p_resolution:state.resolution_at});if(r.error||r.data!==true)throw Error();if(active.current){setState(s=>s?{...s,confirmed:true}:s);setNotice("Your confirmation was recorded.");}}catch{if(active.current){setState(null);setNotice("Confirmation not verified. Refresh to check the current request.");}}finally{lock.current=false;if(active.current)setBusy(false);}}
 if(!["closed","resolved"].includes(status))return null;
 return <div className="bmw-thread-resolution">{state?.resolution_at&&(state.confirmed?<p>Resolution confirmed by you.</p>:<button type="button" disabled={busy||disabled} onClick={()=>void confirm()}>Yes, my issue is resolved</button>)}{notice&&<p role="status">{notice}</p>}{!state&&notice&&<button type="button" onClick={()=>setRefresh(v=>v+1)}>Check again</button>}</div>;
}
