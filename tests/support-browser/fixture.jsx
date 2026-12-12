import React from "react";import{createRoot}from "react-dom/client";
import CustomerHelpGuide from "../../src/site-studio/intelligent-support/CustomerHelpGuide.jsx";
import OwnerSupportIntelligence from "../../src/site-studio/intelligent-support/OwnerSupportIntelligence.jsx";
import {SUPPORT_INTELLIGENCE_FIXTURE} from "../../src/site-studio/intelligent-support/support-intelligence-fixture.js";
import {SupportThread} from "../../src/site-studio/intelligent-support/SupportThread.jsx";
const id="10000000-0000-4000-8000-000000000001";
const mock={rpc:async(name,args)=>{window.calls.push({name,args});if(name==="owner_support_intelligence")return {data:structuredClone(SUPPORT_INTELLIGENCE_FIXTURE)};if(name==="read_support_thread")return {data:{ticket_id:id,subject:"Synthetic",original:"Original synthetic request",original_at:"2026-12-12T00:00:00Z",status:"resolved",resolution_at:"2026-12-12T00:00:00Z",messages:[],next_before:null}};if(name==="support_resolution_state")return {data:{ticket_id:id,resolution_at:"2026-12-12T00:00:00Z",confirmed:false}};return {data:true};}};
window.calls=[];window.actions=[];const act=s=>()=>window.actions.push(s);
createRoot(document.getElementById("root")).render(<main style={{maxWidth:900,margin:"auto",padding:12}}><CustomerHelpGuide client={mock} onContact={act("contact")} onHistory={act("history")}/><OwnerSupportIntelligence client={mock} ownerId={id} onOpen={t=>window.actions.push(t)}/><SupportThread client={mock} accountId={id} ticketId={id}/></main>);
