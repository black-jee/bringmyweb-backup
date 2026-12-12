import React from "react";
import {createRoot} from "react-dom/client";
import OwnerFinanceAccess from "../../src/site-studio/commercial/OwnerFinanceAccess.jsx";
import OwnerBillingRetention from "../../src/site-studio/finance-v2/OwnerBillingRetention.jsx";
import FinanceLegacyOrderDiagnostic from "../../src/site-studio/finance-v2/FinanceLegacyOrderDiagnostic.jsx";
import FinanceReviewCentre from "../../src/site-studio/finance-v2/FinanceReviewCentre.jsx";
import "../../src/site-studio/bhavishya-dashboard.css";
const order="10000000-0000-4000-8000-000000000001",project="20000000-0000-4000-8000-000000000001",fp="a".repeat(32);
const stats=window.reviewFixture={reads:[],notes:[],resolutions:[],invokes:[],unexpected:[],verify:0};
let aal="aal1",retentionReads=0,probe=0,queueReads=0,notes=0;
const row={order_id:order,project_id:project,plan_label:"Synthetic 90-day plan",package_id:"tpl_biostudio_v1",status:"dispute_review",payment_mode:"test",hold_release_available:false,account_hold:true,settled:false,evidence_fingerprint:fp,amount_minor:90000,captured_minor:90000,refund_count:0,refunded_minor:0,dispute_count:1,pending_dispute_count:0,observation_count:1,latest_review:null,abandonment_resolution:{resolved:false,revision:0,token:null}};
const abandonedOrder="10000000-0000-4000-8000-000000000002",oldToken="b".repeat(32),newToken="c".repeat(32);
const abandoned={...row,order_id:abandonedOrder,plan_label:"Synthetic abandoned checkout",status:"provider_review",refund_count:1,refunded_minor:90000,dispute_count:0,abandonment_resolution:{resolved:false,revision:2,token:oldToken}};
let resolutionAttempts=0;
stats.exposeAbandoned=()=>{stats.abandonedVisible=true;};
const count={total_orders:6,no_snapshot:1,preserve_review_evidence:1,preserve_financial:1,preserve_provider_evidence:1,unstarted_cancelled_review_candidate:1,preserve_open_or_unclassified:1};
function reply(data,error=null){const promise=Promise.resolve({data:structuredClone(data),error});promise.abortSignal=()=>promise;return promise;}
function unexpected(x){stats.unexpected.push(x);return reply(null,{code:"42501"});}
const client={auth:{mfa:{getAuthenticatorAssuranceLevel:async()=>({data:{currentLevel:aal}}),listFactors:async()=>({data:{totp:[{id:"fixture-factor",status:"verified"}]}}),challengeAndVerify:async({factorId,code})=>{stats.verify++;if(factorId!=="fixture-factor"||code!=="123456")return {error:{message:"invalid"}};aal="aal2";return {data:{}};}}},rpc(name,args){
 if(aal!=="aal2")return unexpected("before MFA "+name);
 if(name==="finance_v2_refund_capability"){stats.reads.push(name);return reply({target:"Testing001",mode:"test",released:false,intake_ready:false});}
 if(name==="finance_v2_owner_billing_retention_summary"){stats.reads.push(name);return reply({version:1,mode:"test",billing_required:false,disposal_enabled:false,counts:{...count,total_orders:++retentionReads===1?7:6}});}
 if(name==="finance_v2_owner_review_queue"){stats.reads.push(name);if(args.p_limit!==50||args.p_offset!==0)return unexpected("queue scope");return ++queueReads===1?reply([{...row,hold_release_available:true}]):reply(stats.abandonedVisible?[row,abandoned]:[row]);}
 if(name==="finance_v2_owner_record_review_note"){
  stats.notes.push(structuredClone(args));
  if(args.p_order!==order||args.p_expected_revision!==0||args.p_fingerprint!==fp||args.p_decision!=="retain_hold"||args.p_reference!=="fixture-reference"||args.p_reason!=="Synthetic review retains hold")return unexpected("note scope");
  if(++notes===1)return reply(null,{code:"40001"});row.latest_review={revision:1,decision:args.p_decision,evidence_fingerprint:fp,reference:args.p_reference,reason:args.p_reason};return reply({order_id:order,revision:1,evidence_fingerprint:fp,decision:args.p_decision,hold_release_available:false});
 }
 if(name==="finance_v2_owner_abandonment_resolution"){
  stats.resolutions.push(structuredClone(args));
  const proof=abandoned.abandonment_resolution;
  if(!stats.abandonedVisible||proof.resolved||args.p_order!==abandonedOrder||args.p_expected_revision!==proof.revision||args.p_expected_token!==proof.token||args.p_reason!=="Synthetic independently verified refund")return unexpected("resolution scope");
  if(++resolutionAttempts===1){abandoned.abandonment_resolution={resolved:false,revision:3,token:newToken};return reply(null,{code:"40001"});}
  abandoned.abandonment_resolution={resolved:true,revision:4,token:newToken};
  return reply({order_id:abandonedOrder,revision:4,resolved:true,account_hold:true});
 }
 return unexpected(name);
},functions:{invoke(name,{body}){
 stats.invokes.push(structuredClone(body));
 if(aal!=="aal2"||name!=="finance-v2-provider")return unexpected("provider scope");
 if(body.action==="readiness")return ++probe===1?reply({target:"Testing001",ready:true}):reply({target:"Testing001",testLane:true,testCredentials:true,serviceCredentialPresent:true,submitEnabled:false,providerReachable:true,ready:false});
 if(body.action==="legacy-order-diagnostic"&&[0,4].includes(body.offset)){const total=5,offset=body.offset;return reply({target:"Testing001",readOnly:true,offset,total,hasMore:offset===0,rows:Array.from({length:offset===0?4:1},(_,i)=>({generation:"finance_v2",orderId:"10000000-0000-4000-8000-"+String(offset+i+1).padStart(12,"0"),projectId:project,localStatus:"created",amountMinor:90000,createdAt:"2026-12-12T00:00:00Z",observation:"unpaid_observed"}))});}
 return unexpected("provider action "+body.action);
}}};
createRoot(document.getElementById("root")).render(<OwnerFinanceAccess client={client}><OwnerBillingRetention client={client}/><FinanceLegacyOrderDiagnostic client={client}/><FinanceReviewCentre client={client} showRefundQueue={false}/></OwnerFinanceAccess>);
