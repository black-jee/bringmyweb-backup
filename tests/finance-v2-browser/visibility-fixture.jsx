import React,{useState} from "react";
import {createRoot} from "react-dom/client";
import OwnerRefundWorkspace from "../../src/site-studio/finance-v2/OwnerRefundWorkspace.jsx";
import {useOwnerRefundAttention} from "../../src/site-studio/finance-v2/useOwnerRefundAttention.js";
import {useCustomerRefundUpdates} from "../../src/site-studio/finance-v2/useCustomerRefundUpdates.js";
import {StudioWorkspaceAccountMenu} from "../../src/site-studio/refresh/StudioWorkspaceAccountMenu.jsx";
import OwnerProblemReports from "../../src/site-studio/OwnerProblemReports.jsx";
import "../../src/site-studio/bhavishya-dashboard.css";
import "../../src/site-studio/finance-v2/finance-owner-workspace.css";
import "../../src/site-studio/finance-v2/finance-v2-publish.css";
// The account menu uses the real customer workspace geometry, including the unread dot.
import "../../src/site-studio/site-studio-app.css";
const id="00000000-0000-4000-8000-000000000001",now="2026-12-11T00:00:00Z",deadline="2026-12-14T00:00:00Z";
let count=1;const stats=window.visibilityFixture={calls:[],unexpected:0};
const row={id,order_id:id,project_id:id,plan_label:"Synthetic 90-day plan",reason:"technical_failure",details:"Synthetic refund request",mobile_number:"0000000000",capture_recorded_at:now,requested_at:now,standard_deadline:deadline,within_window:true,policy_version:"legacy-manual-review",captured_minor:24900,remaining_minor:24900,approved_minor:null,status:"under_review",submission_claimed:false};
const report={id,site_slug_snapshot:"synthetic-site",category:"form_or_enquiry",status:"new",created_at:now,page_path:"/"};
const reply=data=>{const p=Promise.resolve({data,error:null});p.abortSignal=()=>p;return p;};
const client={rpc(name,args){stats.calls.push(name);
 switch(name){
 case "finance_v2_owner_refund_attention":return reply({version:1,mode:"test",awaiting_review:count,awaiting_completion:0,evidence_mismatch:0});
 case "finance_v2_refund_capability":return reply({target:"Testing001",mode:"test",released:false,intake_ready:true});
 case "finance_v2_list_owner_refunds":return reply([row]);
 case "finance_v2_single_refund_status":return reply(null);
 case "finance_v2_my_refund_notifications":return reply([{request_id:id,order_id:id,event:"requested",amount_minor:null,occurred_at:now}]);
 case "list_platform_problem_reports":return reply([report]);
 case "get_platform_problem_report":return reply([{...report,description:"Synthetic form report",contact_email:null}]);
 case "update_platform_problem_report_status":if(args.p_report_id!==id||args.p_status!=="reviewing"){stats.unexpected++;throw Error("Unexpected status mutation");}report.status=args.p_status;return reply([{report_id:id,status:report.status,updated_at:now}]);
 default:stats.unexpected++;throw Error("Unexpected RPC");
 }},functions:{invoke(){stats.unexpected++;throw Error("No provider mutations");}}};
function Owner(){const [revision,setRevision]=useState(0),attention=useOwnerRefundAttention(client,"owner",revision);
 return <main className="bhavishya-dashboard"><button type="button" onClick={()=>{count=2;setRevision(v=>v+1);}}>Simulate new request count</button><OwnerRefundWorkspace client={client} attention={attention} onQueueChange={()=>setRevision(v=>v+1)}/></main>;
}
function Customer(){const [open,setOpen]=useState(false),[navigated,setNavigated]=useState(false),updates=useCustomerRefundUpdates(client,"customer",open);
 return <main style={{padding:16,maxWidth:"100%",display:"grid",justifyItems:"end"}}><StudioWorkspaceAccountMenu email="fixture@example.invalid" updatesOpen={open} profileOpen={false} onToggleUpdates={()=>setOpen(v=>!v)} onToggleProfile={()=>{}} onOpenProfile={()=>{}} onSignOut={()=>{}} refundUpdates={updates} onOpenRefunds={()=>{setOpen(false);setNavigated(true);}}/>{navigated&&<p>Billing opened</p>}</main>;
}
const mode=new URLSearchParams(location.search).get("view");createRoot(document.getElementById("root")).render(mode==="customer"?<Customer/>:mode==="reports"?<main className="bhavishya-dashboard"><OwnerProblemReports client={client}/></main>:<Owner/>);
