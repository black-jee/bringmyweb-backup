// Actual financial controls and owner MFA wrapper. No network-backed client.
import React from "react";
import {createRoot} from "react-dom/client";
import GrowthStudio from "../../src/site-studio/commercial/GrowthStudio.jsx";
import OwnerFinanceAccess from "../../src/site-studio/commercial/OwnerFinanceAccess.jsx";
import "../../src/site-studio/bhavishya-dashboard.css";
const bio="tpl_biostudio_v1",skill="tpl_skillbridge_education_v1",campaignId="60000000-0000-4000-8000-000000000001";
let aal="aal1",attempt=0;
const stats=window.growthFinanceFixture={reads:[],mutations:[],unexpected:[],verify:0,currentPricing:0,currentAffiliates:0};
let fixed=[{package_id:bio,days:90,revision:1,first_minor:60000,standard_minor:90000}],monthly=[{package_id:bio,revision:1,amount_minor:50000}],flex=[{package_id:bio,revision:1,daily_minor:3000},{package_id:skill,revision:1,daily_minor:3500}],campaigns=[],shortCampaigns=[],passes=[];
const failures=new Set(["commercial_owner_revise_price","commercial_test_owner_revise_monthly","commercial_test_schedule_template_offer","commercial_test_schedule_short_offer"]);
const clone=data=>({data:structuredClone(data),error:null});
const fail=(message,code="42501")=>({data:null,error:{message,code}});
const assert=(condition,message)=>{if(!condition){stats.unexpected.push(message);throw Error(message);}};
const client={auth:{mfa:{getAuthenticatorAssuranceLevel:async()=>clone({currentLevel:aal}),listFactors:async()=>clone({totp:[{id:"fixture-factor",status:"verified"}]}),challengeAndVerify:async args=>{stats.verify++;assert(args.factorId==="fixture-factor","wrong factor");if(args.code!=="123456")return fail("synthetic wrong code");aal="aal2";return clone(true);}}},rpc:async(name,args={})=>{
 if(aal!=="aal2"){stats.unexpected.push("RPC before MFA "+name);return fail("MFA required");}
 switch(name){
 case "commercial_test_growth_overview":stats.reads.push(name);return clone({enabled:true,catalog:fixed,passes,offers:[],rates:[]});
 case "commercial_owner_draft_prices":stats.reads.push(name);return clone(fixed);
 case "commercial_test_owner_monthly_prices":stats.reads.push(name);return clone(monthly);
 case "commercial_test_owner_flex_prices":stats.reads.push(name);return clone(flex);
 case "commercial_test_list_template_offers":stats.reads.push(name);return clone({catalogue:fixed,campaigns});
 case "commercial_test_list_short_offers":stats.reads.push(name);return clone({catalogue:[{kind:"monthly",package_id:bio,revision:monthly[0].revision,rate_minor:monthly[0].amount_minor},{kind:"flex",package_id:bio,revision:flex[0].revision,rate_minor:flex[0].daily_minor}],campaigns:shortCampaigns});
 }
 stats.mutations.push({name,args:structuredClone(args)});
 if(failures.delete(name))return fail(name==="commercial_owner_revise_price"?"revision_conflict":name==="commercial_test_owner_revise_monthly"?"monthly_catalog_changed":name==="commercial_test_schedule_template_offer"?"campaign_overlaps_existing":"short_campaign_overlap",name==="commercial_owner_revise_price"?"40001":"42501");
 const scope=(row,rev)=>assert(args.p_package===row.package_id&&rev===row.revision,"wrong package/revision "+name);
 switch(name){
 case "commercial_owner_revise_price":scope(fixed[0],args.p_revision);assert(args.p_days===90&&args.p_first_minor===65000&&args.p_standard_minor===95000,"fixed price mismatch");fixed=[{...fixed[0],revision:2,first_minor:65000,standard_minor:95000}];return clone(true);
 case "commercial_test_owner_revise_monthly":scope(monthly[0],args.p_revision);assert(args.p_amount_minor===55025,"monthly amount mismatch");monthly=[{...monthly[0],revision:2,amount_minor:55025}];return clone(2);
 case "commercial_test_owner_revise_flex":scope(flex[0],args.p_revision);assert(args.p_daily_minor===3250,"flex amount mismatch");flex=[{...flex[0],revision:2,daily_minor:3250},flex[1]];return clone(2);
 case "commercial_test_schedule_template_offer":scope(fixed[0],args.p_revision);assert(args.p_days===90&&args.p_offer_minor===70000&&args.p_starts_at===null,"campaign amount/scope");campaigns=[{id:campaignId,title:args.p_title,package_id:bio,days:90,offer_minor:args.p_offer_minor,starts_at:new Date().toISOString(),ends_at:args.p_ends_at,status:"active"}];return clone(campaignId);
 case "commercial_test_stop_template_offer":assert(args.p_campaign===campaignId&&campaigns[0]?.status==="active","wrong template campaign");campaigns[0].status="revoked";return clone(true);
 case "commercial_test_schedule_short_offer":scope(monthly[0],args.p_base_revision);assert(args.p_kind==="monthly"&&args.p_rate_minor===50000,"short campaign amount/scope");shortCampaigns=[{kind:"monthly",package_id:bio,revision:3,rate_minor:args.p_rate_minor,campaign_title:args.p_title,campaign_starts_at:new Date().toISOString(),campaign_ends_at:args.p_ends_at,status:"active"}];return clone(3);
 case "commercial_test_stop_short_offer":assert(args.p_kind==="monthly"&&args.p_package===bio&&args.p_revision===3&&shortCampaigns[0]?.status==="active","wrong short campaign");shortCampaigns[0].status="revoked";return clone(true);
 case "commercial_test_growth_issue_pass":assert(args.p_email==="fixture@example.test"&&args.p_package===bio&&args.p_hours===48&&args.p_claim_by===null,"wrong complimentary pass");passes=[{id:"60000000-0000-4000-8000-000000000002",recipient_email:args.p_email,status:"issued",duration_hours:args.p_hours,allowed_package:bio,reason:args.p_reason,claim_by:null}];return clone(true);
 case "commercial_test_growth_revoke":assert(args.p_kind==="pass"&&args.p_id===passes[0]?.id,"wrong pass");passes[0].status="revoked";return clone(true);
 default:stats.unexpected.push(name);return fail("Unexpected RPC");
 }
}};
createRoot(document.getElementById("root")).render(<OwnerFinanceAccess client={client}><GrowthStudio client={client} onManageCurrentPricing={()=>stats.currentPricing++} onManageCurrentAffiliates={()=>stats.currentAffiliates++}/></OwnerFinanceAccess>);
