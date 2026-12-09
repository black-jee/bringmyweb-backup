import React,{useEffect,useRef} from "react";
import PolicyAcceptancePanel from "./PolicyAcceptancePanel.jsx";
import "../reconstruction/website-action-dialog.css";
export default function PolicyAcceptanceDialog({client,state,onResolve}){
 const ref=useRef(null),resolved=useRef(false);
 useEffect(()=>{
   const dialog=ref.current,previous=document.activeElement;
   dialog.showModal();
   return ()=>{dialog.close();if(previous instanceof HTMLElement&&previous.isConnected)previous.focus();};
 },[]);
 const resolve=value=>{if(resolved.current)return;resolved.current=true;onResolve(value===true);};
 return <dialog ref={ref} className="bmw-website-action-dialog" aria-label="Review website publishing policies" onCancel={e=>{e.preventDefault();resolve(false);}}>
  <PolicyAcceptancePanel client={client} state={state} onAccepted={()=>resolve(true)} onCancel={()=>resolve(false)}/>
 </dialog>;
}
