import React,{useEffect,useState,useMemo} from "react";
import AffiliateApplicationForm from "./AffiliateApplicationForm.jsx";
import AffiliateDashboard from "./AffiliateDashboard.jsx";
import {AffiliateTestCustomer,testAffiliateEnabled} from "./AffiliateTestWorkspace.jsx";
import AffiliateWithdrawal from "./AffiliateWithdrawal.jsx";
import FinanceAffiliateOverview from "./FinanceAffiliateOverview.jsx";
import {createAffiliateClient} from "./affiliate-client.js";
export default function AffiliatePanel(props){return <AffiliatePanelSession key={props.userId||"signed-out"} {...props}/>;}
function AffiliatePanelSession({supabase,userId,enabled=false,origin,financeV2=false}){
 const withdrawalsEnabled=import.meta.env.VITE_SITE_AFFILIATE_WITHDRAWALS_ENABLED==="true"&&import.meta.env.VITE_SITE_AFFILIATE_ENROLLMENT_PREVIEW!=="true";
 const client=useMemo(()=>createAffiliateClient({supabase,enabled,withdrawalsEnabled}),[supabase,enabled,withdrawalsEnabled]);
 const [state,setState]=useState({loading:true,error:null,summary:null});
 const [revision,setRevision]=useState(0);
 const [identity,setIdentity]=useState(null);
 useEffect(()=>{let alive=true;if(!enabled||!userId)return;supabase.rpc(testAffiliateEnabled?'bmw_test_affiliate_my_identity':'bmw_affiliate_my_identity').then(r=>{if(alive&&!r.error)setIdentity(r.data);},()=>{});return()=>{alive=false;};},[supabase,enabled,userId,revision]);

 const [application,setApplication]=useState(null);
 const needsApplication=!state.loading&&!state.error&&(!state.summary||state.summary.affiliate_status==="pending");
 useEffect(()=>{let alive=true;setApplication(null);if(!enabled||!userId||!needsApplication||!testAffiliateEnabled)return;supabase.rpc("bmw_test_affiliate_application_status").then(({data,error})=>{if(alive)setApplication(error||typeof data?.application_submitted!=="boolean"?{error:true}:data);},()=>{if(alive)setApplication({error:true});});return()=>{alive=false;};},[supabase,enabled,userId,needsApplication,revision]);
 useEffect(()=>{let alive=true;if(!enabled||!userId)return;setState({loading:true,error:null,summary:null});client.dashboard().then(summary=>{if(alive)setState({loading:false,error:null,summary});},()=>{if(alive)setState({loading:false,error:true,summary:null});});return()=>{alive=false;};},[client,userId,enabled,revision]);
 const applicationPanel=needsApplication?(testAffiliateEnabled?(application?.error?<p role="alert">Application service is unavailable. Refresh after the required backend is installed.</p>:!application?<p role="status">Checking application status…</p>:application.application_submitted?<p role="status">Application submitted. Awaiting owner review.</p>:<AffiliateApplicationForm key={userId} supabase={supabase} onSubmitted={()=>setRevision(v=>v+1)}/>):<p>New partner enrollment is not open in this environment.</p>):null;
 if(!enabled||!userId)return null;
 if(financeV2&&!testAffiliateEnabled)return <section className="bmw-affiliate"><p role="alert">Current affiliate programme is unavailable in this environment. No earlier payment workflow has been activated.</p></section>;
 return <AffiliateDashboard financeV2={financeV2} financeEarnings={financeV2&&testAffiliateEnabled&&state.summary?.affiliate_status==="active"?<FinanceAffiliateOverview client={supabase} refreshKey={revision}/>:null} enabled loading={state.loading} error={state.error} summary={state.summary} applicationPanel={applicationPanel} onRetry={()=>setRevision(v=>v+1)} referralOrigin={origin} testMode={testAffiliateEnabled} identity={identity} withdrawalPanel={testAffiliateEnabled&&state.summary?.affiliate_status==="active"?(financeV2?<details className="bmw-affiliate-archive"><summary>Earlier test earnings & payout records</summary><p>Only older-plan earnings appear here. They are separate from the current commission programme. No real transfer is permitted.</p><AffiliateTestCustomer key={userId} supabase={supabase} summary={state.summary} onRefresh={()=>setRevision(v=>v+1)} historicalOnly/></details>:<AffiliateTestCustomer key={userId} supabase={supabase} summary={state.summary} onRefresh={()=>setRevision(v=>v+1)}/>):!financeV2&&withdrawalsEnabled&&state.summary?.affiliate_status==="active"?<AffiliateWithdrawal key={userId} client={client}/>:null}/>;
}
