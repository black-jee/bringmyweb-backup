import React,{useState} from "react";
import {createRoot} from "react-dom/client";
import AffiliatePanel from "../../src/site-studio/affiliate/AffiliatePanel.jsx";
import {AffiliateTestOwner} from "../../src/site-studio/affiliate/AffiliateTestWorkspace.jsx";
const affiliate="00000000-0000-4000-8000-000000000010",user="00000000-0000-4000-8000-000000000002",req="00000000-0000-4000-8000-000000000099",order="00000000-0000-4000-8000-000000000101";
const date="2026-12-11T12:00:00Z",code="PARTNERAAAA1";
let status=null,application=null,destination=null,credited=false,request=null,riskRevision=0,riskDecision=null;
const stats={applies:0,approves:0,destinations:0,requests:0,decisions:[],oldRateCalls:0,oldPayoutCalls:0,riskDecisions:[]};
window.fixture={stats,credit:()=>{credited=true;}};
const identity=()=>({affiliate_id:affiliate,display_name:"Fixture Partner",email:"partner@example.invalid",provider:"email",status});
const result=data=>{const p=Promise.resolve({data,error:null});p.abortSignal=()=>p;return p;};
const fail=()=>{const p=Promise.resolve({data:null,error:{message:"unavailable"}});p.abortSignal=()=>p;return p;};
const overview=()=>({mode:"test",payable:false,minimum_minor:50000,referrals:credited?2:0,paid_referrals:credited?2:0,eligible_minor:credited&&!request?55000:0,pending_minor:0,uncalculated_count:0,reserved_minor:request&&["requested","approved"].includes(request.status)?55000:0,recorded_minor:request?.status==="recorded"?55000:0,standard_rate_min:1500,standard_rate_max:1500,personal_rate:null,destination,requests:request?[request]:[],open_request:request&&["requested","approved"].includes(request.status)?request:null});
const client={rpc(name,args={}){
 if(name==="finance_v2_withdrawal_capability")return result({target:"Testing001",mode:"test",payable:false,withdrawal_mode:new URLSearchParams(location.search).has("paused")?"paused":"legacy"});
 if(name==="bmw_affiliate_dashboard")return result(status?[{affiliate_status:status,referral_code:code}]:[]);
 if(name==="bmw_test_affiliate_my_identity")return result(status?identity():null);
 if(name==="bmw_test_affiliate_application_status")return result({application_submitted:!!application});
 if(name==="bmw_test_affiliate_apply"){stats.applies++;application=args;status="pending";return result(affiliate);}
 if(name==="bmw_test_affiliate_owner_desk")return result({applications:status==="pending"?[{id:affiliate,display_name:"Fixture Partner",email:"partner@example.invalid",created_at:date}]:[],destinations:destination?.status==="pending"?[{affiliate_id:affiliate,display_name:"Fixture Partner",email:"partner@example.invalid",vpa:destination.vpa,updated_at:date}]:[],verified_orders:1,payouts:[]});
 if(name==="bmw_test_affiliate_directory")return result({total:status?1:0,results:status?[{affiliate_id:affiliate,identity:identity(),available_minor:6000,reserved_minor:0,paid_minor:0,referrals:1,paid_referrals:1,upi_status:destination?.status}]:[]});
 if(name==="bmw_test_affiliate_owner_profile")return result({identity:identity(),destination,commissions:[],history:[]});
 if(name==="bmw_test_affiliate_application_review")return result({affiliate_id:affiliate,terms_version:"partner-application-test-v1",full_name:application.p_name,contact_phone:application.p_phone,city:application.p_city,promotion_method:application.p_method,profile_url:application.p_profile,promotion_summary:application.p_summary,submitted_at:date});
 if(name==="bmw_affiliate_transition_account"){stats.approves++;status=args.p_next;return result(status);}
 if(name==="bmw_test_affiliate_submit_upi"){stats.destinations++;destination={vpa:args.p_vpa,status:"pending"};return result(true);}
 if(name==="bmw_test_affiliate_review_upi"){destination={...destination,status:args.p_approve?"approved":"rejected"};return result(true);}
 if(name==="bmw_test_affiliate_dashboard")return result({identity:identity(),minimum_minor:50000,referrals:1,paid_referrals:1,available_minor:6000,paid_minor:0,destination,history:[],commissions:[{order_id:order,commission_minor:6000,amount_minor:40000,status:"available",paid_at:date}]});
 if(name==="finance_v2_my_affiliate_overview")return result(overview());
 if(name==="finance_v2_my_affiliate_earnings")return result({mode:"test",payable:false,has_more:false,rows:credited?[{order_id:order,capture_at:date,rate_bps:1500,commission_minor:55000,status:request?.status==="recorded"?"simulation_recorded":request?"withdrawal_reserved":"reviewed_test_only"}]:[]});
 if(name==="finance_v2_request_test_withdrawal"){if(args.p_expected_minor!==55000||request||destination?.status!=="approved")return fail();stats.requests++;request={id:req,amount_minor:55000,status:"requested",requested_at:date,approved_at:null,closed_at:null,reference:null};return result({...request,simulation:true,payable:false});}
 if(name==="finance_v2_owner_test_withdrawal_queue")return result(request?[{...request,affiliate_id:affiliate,referral_code:code,destination:destination.vpa,item_count:2,needs_review:riskDecision==="hold",simulation:true,payable:false}]:[]);
 if(name==="finance_v2_owner_review_test_withdrawal"){if((args.p_action!=="reject"&&riskDecision==="hold")||args.p_request!==req||args.p_expected_minor!==55000||args.p_expected_status!==request?.status)return fail();stats.decisions.push(args.p_action);request={...request,status:args.p_action==="approve"?"approved":args.p_action==="record"?"recorded":"rejected",reference:args.p_reference,approved_at:date,closed_at:args.p_action==="approve"?null:date};return result({...request,simulation:true,payable:false});}
 if(name==="finance_v2_owner_affiliate_risk_queue")return result(credited?[{order_id:order,referral_code:code,capture_at:date,captured_minor:400000,revision:riskRevision,decision:riskDecision,reason:riskDecision?"Reviewed fixture commission":null,review_required:riskDecision==="hold",evidence_token:"a".repeat(32),signals:[],recorded:request?.status==="recorded"}]:[]);
 if(name==="finance_v2_owner_review_affiliate_risk"){if(args.p_order!==order||args.p_expected_revision!==riskRevision||args.p_expected_evidence_token!=="a".repeat(32)||request?.status==="recorded"||!["hold","clear"].includes(args.p_decision))return fail();riskRevision++;riskDecision=args.p_decision;stats.riskDecisions.push(riskDecision);return result({order_id:order,revision:riskRevision,decision:riskDecision,review_required:riskDecision==="hold"});}
 if(name==="finance_v2_owner_affiliate_rates")return result([{affiliate_id:affiliate,referral_code:code,status:"active",revision:0,active_override:false,rate_bps:null,expires_at:null}]);
 if(name.includes("commercial_test_partner_rate")||name.includes("commercial_test_set_partner_rate")){stats.oldRateCalls++;return fail();}
 if(name==="bmw_test_affiliate_request"||name.includes("finance_v2_owner_approve_test_payout")||name.includes("finance_v2_owner_record_test_payout")){stats.oldPayoutCalls++;return fail();}
 return fail();
}};
function Fixture(){const [role,setRole]=useState("customer");return <><nav><button onClick={()=>setRole("customer")}>Show customer</button><button onClick={()=>setRole("owner")}>Show owner</button></nav>{role==="customer"?<AffiliatePanel key="customer" enabled supabase={client} userId={user} origin="https://preview.example.invalid" financeV2/>:<section className="bmw-affiliate"><AffiliateTestOwner key="owner" supabase={client} financeV2/></section>}</>;}
createRoot(document.getElementById("root")).render(<Fixture/>);
