import React from "react";
import {createRoot} from "react-dom/client";
import {CustomerRefundPanel,OwnerRefundPanel} from "../../src/site-studio/finance-v2/RefundPanels.jsx";
import {createRefundApi} from "../../src/site-studio/finance-v2/refund-api.js";
import "../../src/site-studio/bhavishya-dashboard.css";
import "../../src/site-studio/finance-v2/finance-v2-publish.css";
const id=n=>"00000000-0000-4000-8000-"+String(n).padStart(12,"0"),order=id(1),request=id(2),project=id(3);
const full=new URLSearchParams(location.search).has("full"),review=new URLSearchParams(location.search).has("review");
const late=new URLSearchParams(location.search).has("late"),expectedAmount=late?30000:10000;
let current=full?{id:request,order_id:order,project_id:project,plan_label:"Monthly",details:"Synthetic full refund",reason:"technical_failure",status:"processed",requested_at:"2026-12-11T00:00:00Z",standard_deadline:"2026-12-13T00:00:00Z",within_window:true,approved_minor:30000,captured_minor:30000,remaining_minor:0,submission_claimed:true,policy_version:"refund-v1-72h"}:null;
const stats=window.refundFixture={requests:0,decisions:0,submissions:0,recoveries:0,finalizations:0};
const check=(ok)=>{if(!ok)throw Error("fixture identity or state mismatch");};
const api=createRefundApi({
 async rpc(name,args){
  if(name==="finance_v2_list_refund_requests"){check(args.p_order===order);return {data:current?[current]:[]};}
  if(name==="finance_v2_list_owner_refunds")return {data:current?[current]:[]};
  if(name==="finance_v2_submit_support_refund_request"){
   check(args.p_order===order&&typeof args.p_key==="string"&&!current&&args.p_reason==="technical_failure"&&args.p_mobile==="+919876543210");
   stats.requests++;current={id:request,order_id:order,project_id:project,plan_label:"Monthly",details:args.p_details,mobile_number:args.p_mobile,reason:args.p_reason,status:"under_review",requested_at:late?"2026-12-15T00:00:00Z":"2026-12-11T00:00:00Z",standard_deadline:"2026-12-13T00:00:00Z",within_window:!late,approved_minor:null,captured_minor:30000,remaining_minor:30000,submission_claimed:false,policy_version:"refund-v1-72h"};
   return {data:{request_id:request,status:"requested"}};
  }
  if(name==="finance_v2_review_refund_request"){
   check(args.p_request===request&&current.status==="under_review"&&args.p_decision==="approved"&&args.p_amount===expectedAmount);
   stats.decisions++;current={...current,status:"approved",approved_minor:expectedAmount};
   return {data:{request_id:request,status:"approved",approved_minor:expectedAmount,money_moved:false}};
  }
  if(name==="finance_v2_owner_refund_finalization_context"){
   check(args.p_request===request&&current.status==="reconciling");
   return {data:{request_id:request,approved_minor:expectedAmount,captured_minor:30000,cumulative_minor:expectedAmount,full_refund:late,referred:true,has_settlement:true,starts_at:"2026-12-01T00:00:00Z",expires_at:"2026-12-31T00:00:00Z",retained_end_limit:"2026-12-31T00:00:00Z"}};
  }
  if(name==="finance_v2_owner_finalize_full_refund"){
   check(late&&args.p_request===request&&current.status==="reconciling");
   stats.finalizations++;current={...current,status:"processed",remaining_minor:0};
   return {data:{request_id:request,status:"processed",refunded_minor:30000,duplicate:false}};
  }
  if(name==="finance_v2_owner_finalize_refund"){
   check(args.p_request===request&&current.status==="reconciling"&&args.p_retained_end==="2026-12-21T00:00:00.000Z"&&args.p_retained_tax===100&&args.p_retained_gateway===200);
   stats.finalizations++;current={...current,status:"processed",remaining_minor:20000};
   return {data:{request_id:request,status:"processed",refunded_minor:10000,duplicate:false}};
  }
  throw Error("Unrecognized synthetic RPC");
 },
 functions:{async invoke(name,{body}){
  check(name==="finance-v2-provider"&&body.requestId===request);
  if(body.action==="submit-refund"){check(current.status==="approved"&&!current.submission_claimed);stats.submissions++;current={...current,status:"processing",submission_claimed:true};return {data:{requestId:request,status:"provider_observed",moneyConfirmed:false}};}
  if(body.action==="recover-refund"){check(["processing","reconciling"].includes(current.status)&&current.submission_claimed);stats.recoveries++;current={...current,status:"reconciling"};return {data:{requestId:request,status:"reconciling",providerProcessed:true,moneyConfirmed:false}};}
  throw Error("Unrecognized synthetic provider action");
 }}
},{target:"Testing001",mode:"test",released:true});
function App(){
 const [view,setView]=React.useState("customer");
 return <main style={{maxWidth:960,margin:"auto",padding:12}}><nav><button onClick={()=>setView("customer")}>Customer fixture</button><button onClick={()=>setView("owner")}>Owner fixture</button></nav>{view==="customer"?<CustomerRefundPanel order={{id:order,captured_minor:30000,refund_state:review?"review_required":full?"partial":"none"}} api={api}/>:<OwnerRefundPanel api={api}/>}</main>;
}
createRoot(document.getElementById("root")).render(<App/>);
