import React from "react";
import {createRoot} from "react-dom/client";
import {supabase} from "../../src/services/supabase/client.js";
import BhavishyaDashboardApp from "../../src/site-studio/BhavishyaDashboardApp.jsx";
import "../../src/site-studio/bhavishya-dashboard.css";
const owner={id:"00000000-0000-4000-8000-000000000010",email:"bhavishya@auth.bhavishyacodz.invalid"};
const ticket={ticket_id:"00000000-0000-4000-8000-000000000020",subject:"Synthetic private ticket",customer_email:"private-fixture@example.invalid",project_name:"Fixture website",category:"general_feedback",status:"new",message:"Synthetic private message",created_at:"2026-12-12T00:00:00Z",updated_at:"2026-12-12T00:00:00Z"};
let level="aal1",session={user:owner,access_token:"fixture-aal1"},notes=[],pendingDetail=null;
const listeners=new Set(),stats=window.ownerSupportFixture={calls:[],denied:0,unexpected:[],holdDetail:false,detailPending:false};
const emit=event=>{for(const fn of [...listeners])fn(event,session);};
stats.downgrade=()=>{level="aal1";session={user:owner,access_token:"fixture-aal1-next"};emit("TOKEN_REFRESHED");};
stats.releaseDetail=()=>{if(pendingDetail){pendingDetail({data:[{...ticket}],error:null});pendingDetail=null;stats.detailPending=false;}};
const reply=data=>{const p=Promise.resolve({data,error:null});p.abortSignal=()=>p;return p;};
supabase.auth.getSession=async()=>({data:{session},error:null});
supabase.auth.getUser=async()=>({data:{user:session?.user||null},error:null});
supabase.auth.onAuthStateChange=fn=>{listeners.add(fn);return {data:{subscription:{unsubscribe:()=>listeners.delete(fn)}}};};
supabase.auth.signOut=async()=>{session=null;emit("SIGNED_OUT");return {error:null};};
supabase.auth.mfa.getAuthenticatorAssuranceLevel=async()=>({data:{currentLevel:level},error:null});
supabase.auth.mfa.listFactors=async()=>({data:{totp:[{id:"fixture-factor",status:"verified"}]},error:null});
supabase.auth.mfa.challengeAndVerify=async({factorId,code})=>{if(factorId!=="fixture-factor"||code!=="123456")return {error:new Error("fixture rejected")};level="aal2";session={user:owner,access_token:"fixture-aal2"};emit("MFA_CHALLENGE_VERIFIED");return {error:null};};
supabase.from=table=>{if(table!=="profiles"){stats.unexpected.push(table);throw Error("Unexpected table");}const chain={select:()=>chain,eq:()=>chain,maybeSingle:async()=>({data:{platform_role:new URLSearchParams(location.search).get("role")==="customer"?"customer":"owner"},error:null})};return chain;};
supabase.rpc=(name,args={})=>{
 stats.calls.push({name,level,queue:args.p_queue||null});
 if(name==="admin_list_site_entitlement_monitor")return reply([]);
 if(name==="finance_v2_owner_refund_attention")return reply({version:1,mode:"test",awaiting_review:0,awaiting_completion:0,evidence_mismatch:0});
 if(name==="owner_workspace_queue_count"&&args.p_queue!=="support")return reply({version:1,queue:args.p_queue,outstanding:0});
 const support=name==="owner_workspace_queue_count"&&args.p_queue==="support"||["list_site_customer_support_tickets","get_site_customer_support_ticket","list_site_customer_support_internal_notes","update_site_customer_support_ticket_status","add_site_customer_support_internal_note"].includes(name);
 if(support&&level!=="aal2"){stats.denied++;const p=Promise.resolve({data:null,error:{code:"42501"}});p.abortSignal=()=>p;return p;}
 if(name==="owner_workspace_queue_count"&&args.p_queue==="support")return reply({version:1,queue:"support",outstanding:1});
 if(name==="list_site_customer_support_tickets")return reply(!args.p_status||args.p_status===ticket.status?[{...ticket}]:[]);
 if(name==="get_site_customer_support_ticket"&&args.p_ticket_id===ticket.ticket_id){if(stats.holdDetail){stats.holdDetail=false;stats.detailPending=true;return new Promise(resolve=>{pendingDetail=resolve;});}return reply([{...ticket}]);}
 if(name==="list_site_customer_support_internal_notes"&&args.p_ticket_id===ticket.ticket_id)return reply([...notes]);
 if(name==="update_site_customer_support_ticket_status"&&args.p_ticket_id===ticket.ticket_id&&args.p_status==="in_progress"){ticket.status=args.p_status;return reply([{ticket_id:ticket.ticket_id,status:ticket.status,updated_at:ticket.updated_at}]);}
 if(name==="add_site_customer_support_internal_note"&&args.p_ticket_id===ticket.ticket_id&&args.p_note==="Synthetic internal note"){notes.push({note_id:1,note:args.p_note,created_at:ticket.updated_at});return reply(1);}
 stats.unexpected.push(name);throw Error("Unexpected synthetic RPC");
};
createRoot(document.getElementById("root")).render(<BhavishyaDashboardApp/>);
