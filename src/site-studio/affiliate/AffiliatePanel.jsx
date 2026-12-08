import React,{useEffect,useState,useMemo,useRef} from "react";
import AffiliateDashboard from "./AffiliateDashboard.jsx";
import AffiliateDemo from "./AffiliateDemo.jsx";
import AffiliateWithdrawal from "./AffiliateWithdrawal.jsx";
import {createAffiliateClient} from "./affiliate-client.js";
export default function AffiliatePanel(props){return <AffiliatePanelSession key={props.userId||"signed-out"} {...props}/>;}
function AffiliatePanelSession({supabase,userId,enabled=false,origin}){
 const withdrawalsEnabled=import.meta.env.VITE_SITE_AFFILIATE_WITHDRAWALS_ENABLED==="true"&&import.meta.env.VITE_SITE_AFFILIATE_ENROLLMENT_PREVIEW!=="true";
 const client=useMemo(()=>createAffiliateClient({supabase,enabled,withdrawalsEnabled}),[supabase,enabled,withdrawalsEnabled]);
 const [state,setState]=useState({loading:true,error:null,summary:null});
 const [revision,setRevision]=useState(0);
 const [showDemo,setShowDemo]=useState(false);
 const demoEnabled=import.meta.env.VITE_SITE_STUDIO_DEPLOYMENT_ENVIRONMENT==="preview"&&import.meta.env.VITE_SITE_AFFILIATE_ENROLLMENT_PREVIEW==="true"&&import.meta.env.VITE_SITE_AFFILIATE_DEMO_ENABLED==="true";
 const pending=useRef(false);
 useEffect(()=>{let alive=true;if(!enabled||!userId)return;setState({loading:true,error:null,summary:null});client.dashboard().then(summary=>{if(alive)setState({loading:false,error:null,summary});},()=>{if(alive)setState({loading:false,error:true,summary:null});});return()=>{alive=false;};},[client,userId,enabled,revision]);
 async function register(){if(pending.current)return;pending.current=true;setState(s=>({...s,loading:true,error:null}));try{await client.register();setRevision(v=>v+1);}catch{setState({loading:false,error:true,summary:null});}finally{pending.current=false;}}
 if(!enabled||!userId)return null;
 return <>{demoEnabled&&<div className="bmw-affiliate"><button onClick={()=>setShowDemo(v=>!v)}>{showDemo?"Back to actual enrollment":"Try sample earnings & payouts"}</button></div>}{demoEnabled&&showDemo?<AffiliateDemo/>:<AffiliateDashboard enabled loading={state.loading} error={state.error} summary={state.summary} onRegister={register} onRetry={()=>setRevision(v=>v+1)} referralOrigin={origin} withdrawalPanel={withdrawalsEnabled&&state.summary?.affiliate_status==="active"?<AffiliateWithdrawal key={userId} client={client}/>:null}/>}</>;
}
