import React,{useEffect,useState,useMemo,useRef} from "react";
import AffiliateDashboard from "./AffiliateDashboard.jsx";
import {AffiliateTestCustomer,testAffiliateEnabled} from "./AffiliateTestWorkspace.jsx";
import AffiliateWithdrawal from "./AffiliateWithdrawal.jsx";
import {createAffiliateClient} from "./affiliate-client.js";
export default function AffiliatePanel(props){return <AffiliatePanelSession key={props.userId||"signed-out"} {...props}/>;}
function AffiliatePanelSession({supabase,userId,enabled=false,origin}){
 const withdrawalsEnabled=import.meta.env.VITE_SITE_AFFILIATE_WITHDRAWALS_ENABLED==="true"&&import.meta.env.VITE_SITE_AFFILIATE_ENROLLMENT_PREVIEW!=="true";
 const client=useMemo(()=>createAffiliateClient({supabase,enabled,withdrawalsEnabled}),[supabase,enabled,withdrawalsEnabled]);
 const [state,setState]=useState({loading:true,error:null,summary:null});
 const [revision,setRevision]=useState(0);
 const [identity,setIdentity]=useState(null);
 useEffect(()=>{let alive=true;if(!enabled||!userId)return;supabase.rpc(testAffiliateEnabled?'bmw_test_affiliate_my_identity':'bmw_affiliate_my_identity').then(r=>{if(alive&&!r.error)setIdentity(r.data);},()=>{});return()=>{alive=false;};},[supabase,enabled,userId,revision]);

 const pending=useRef(false);
 useEffect(()=>{let alive=true;if(!enabled||!userId)return;setState({loading:true,error:null,summary:null});client.dashboard().then(summary=>{if(alive)setState({loading:false,error:null,summary});},()=>{if(alive)setState({loading:false,error:true,summary:null});});return()=>{alive=false;};},[client,userId,enabled,revision]);
 async function register(){if(pending.current)return;pending.current=true;setState(s=>({...s,loading:true,error:null}));try{await client.register();setRevision(v=>v+1);}catch{setState({loading:false,error:true,summary:null});}finally{pending.current=false;}}
 if(!enabled||!userId)return null;
 return <AffiliateDashboard enabled loading={state.loading} error={state.error} summary={state.summary} onRegister={register} onRetry={()=>setRevision(v=>v+1)} referralOrigin={origin} testMode={testAffiliateEnabled} identity={identity} withdrawalPanel={testAffiliateEnabled&&state.summary?.affiliate_status==="active"?<AffiliateTestCustomer key={userId} supabase={supabase} summary={state.summary} onRefresh={()=>setRevision(v=>v+1)}/>:withdrawalsEnabled&&state.summary?.affiliate_status==="active"?<AffiliateWithdrawal key={userId} client={client}/>:null}/>;
}
