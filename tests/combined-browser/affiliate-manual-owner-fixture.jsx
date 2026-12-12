// Actual manual affiliate components. All RPC outcomes are synthetic;
 // never invokes a provider or bank, and never sends money.
import React from "react";
import {createRoot} from "react-dom/client";
import OwnerFinanceAccess from "../../src/site-studio/commercial/OwnerFinanceAccess.jsx";
import AffiliateManualOwner from "../../src/site-studio/affiliate/AffiliateManualOwner.jsx";
import AffiliatePayableQueue from "../../src/site-studio/affiliate/AffiliatePayableQueue.jsx";
import AffiliateCommissionReview from "../../src/site-studio/affiliate/AffiliateCommissionReview.jsx";
import "../../src/site-studio/bhavishya-dashboard.css";
const ids={commission:"fixture-commission-eligible",blocked:"fixture-commission-blocked",destination:"fixture-destination",payout:"fixture-payout",blockedPayout:"fixture-payout-blocked"};
const stats=window.manualOwnerFixture={reads:[],mutations:[],unexpected:[],mfa:0};
let aal="aal1",destinations=[{request_id:ids.destination,affiliate_id:"fixture-partner",vpa:"fixture@example.invalid"}],commission=[{commission_id:ids.commission,amount_minor:55000,eligible_after:"2026-01-01T00:00:00Z",can_approve:true},{commission_id:ids.blocked,amount_minor:12000,eligible_after:"2099-01-01T00:00:00Z",can_approve:false}],history=[];
let payouts=[{payout_id:ids.payout,payout_status:"requested",amount_minor:55000,affiliate_email:"eligible@example.invalid",referral_code:"FIXTURE01",destination_label:"Synthetic approved destination",requested_at:"2026-12-01T00:00:00Z",already_prepared:false,clearance_ready:true,has_adjustment:false,has_recovery_debt:false},{payout_id:ids.blockedPayout,payout_status:"requested",amount_minor:12000,affiliate_email:"blocked@example.invalid",referral_code:"FIXTURE02",requested_at:"2026-12-02T00:00:00Z",already_prepared:false,clearance_ready:false,has_adjustment:true,has_recovery_debt:true}];
let firstApproval=true,firstPrepare=true,firstRecord=true;
const reply=(data,error=null)=>({data:structuredClone(data),error});
const deny=()=>reply(null,{code:"42501"});
const require=(condition,name)=>{if(!condition){stats.unexpected.push(name);throw Error(name);}};
const client={auth:{mfa:{getAuthenticatorAssuranceLevel:async()=>reply({currentLevel:aal}),listFactors:async()=>reply({totp:[{id:"fixture-factor",status:"verified"}]}),challengeAndVerify:async({factorId,code})=>{stats.mfa++;require(factorId==="fixture-factor"&&code==="123456","bad MFA");aal="aal2";return reply(true);}}},rpc:async(name,args)=>{
 require(aal==="aal2","RPC before MFA");
 if(name==="bmw_affiliate_owner_manual_destinations"){require(args.p_limit===50,name);stats.reads.push(name);return reply(destinations);}
 if(name==="bmw_affiliate_owner_commissions"){require(args.p_limit===50,name);stats.reads.push(name);return reply(commission);}
 if(name==="bmw_affiliate_owner_manual_queue"){require(args.p_limit===25&&args.p_after===null&&args.p_after_id===null,name);stats.reads.push(name);return reply({requests:payouts,history,pending_count:payouts.length,pending_minor:payouts.reduce((s,p)=>s+p.amount_minor,0),ready_minor:payouts.filter(p=>p.clearance_ready&&!p.already_prepared).reduce((s,p)=>s+p.amount_minor,0),paid_minor:history.reduce((s,p)=>s+p.amount_minor,0)});}
 stats.mutations.push({name,args:structuredClone(args)});
 if(name==="bmw_affiliate_owner_approve_commission"){require(args.p_id===ids.commission,name);if(firstApproval){firstApproval=false;return deny();}commission=commission.filter(r=>r.commission_id!==args.p_id);return reply(true);}
 if(name==="bmw_affiliate_owner_review_manual_destination"){require(args.p_id===ids.destination&&args.p_approve===true&&args.p_checked===true,name);destinations=[];return reply("approved");}
 if(name==="bmw_affiliate_owner_review_payout"){require(args.p_id===ids.payout&&args.p_expected==="requested"&&args.p_next==="reviewing"&&payouts[0].payout_status==="requested",name);payouts[0].payout_status="reviewing";return reply("reviewing");}
 if(name==="bmw_affiliate_owner_prepare_manual_transfer"){require(args.p_id===ids.payout&&payouts[0].payout_status==="reviewing",name);if(firstPrepare){firstPrepare=false;return reply({vpa:"fixture@example.invalid",amount_minor:54999});}payouts[0].already_prepared=true;return reply({vpa:"fixture@example.invalid",amount_minor:55000,already_prepared:true});}
 if(name==="bmw_affiliate_owner_confirm_manual_transfer"){require(args.p_id===ids.payout&&args.p_reference==="SYNTHETIC-REF-01"&&args.p_amount_minor===55000&&args.p_confirmed===true&&args.p_transferred_at==="2026-12-12T10:30:00.000Z"&&payouts[0].already_prepared,name);if(firstRecord){firstRecord=false;return deny();}history=[{...payouts[0],paid_at:args.p_transferred_at,evidence_source:"owner_manual",bank_reference:args.p_reference}];payouts=payouts.filter(p=>p.payout_id!==args.p_id);return reply(true);}
 stats.unexpected.push(name);return deny();
}};
createRoot(document.getElementById("root")).render(<OwnerFinanceAccess client={client}><div aria-label="Synthetic affiliate acceptance"><AffiliateCommissionReview supabase={client} enabled/><AffiliateManualOwner supabase={client} enabled/><AffiliatePayableQueue supabase={client} enabled/></div></OwnerFinanceAccess>);
