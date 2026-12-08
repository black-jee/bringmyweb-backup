import React,{useEffect,useState} from "react";
import OwnerAuthenticatorSetup from "./affiliate/OwnerAuthenticatorSetup.jsx";

export function OwnerTemplateCatalogue(){
 const [state,setState]=useState({loading:true,items:[],error:false});
 const [showRetired,setShowRetired]=useState(false);
 const [revision,setRevision]=useState(0);
 useEffect(()=>{let alive=true;setState({loading:true,items:[],error:false});
 import("./packages/registry.js").then(({listSiteStudioTemplates})=>{
 if(alive)setState({loading:false,items:listSiteStudioTemplates({includeNonActive:true}).map(p=>p.metadata),error:false});
 }).catch(()=>{if(alive)setState({loading:false,items:[],error:true});});
 return()=>{alive=false;};},[revision]);
 const visible=state.items.filter(t=>showRetired||t.status==="active");
 return <div className="bhavishya-existing-module"><h1>Template catalogue</h1><p>Read-only view of the template packages in this application build. Database release availability is not inferred.</p>
 {state.loading?<p role="status">Loading catalogue…</p>:state.error?<p role="alert">Catalogue unavailable. <button type="button" onClick={()=>setRevision(v=>v+1)}>Retry</button></p>:<>
 <label><input type="checkbox" checked={showRetired} onChange={e=>setShowRetired(e.target.checked)}/> Include inactive packages</label>
 <div className="bhavishya-module-grid">{visible.map(t=><article key={t.id} className="bhavishya-existing-card"><small>{t.category}</small><h2>{t.name}</h2><p>{t.description}</p><small>Version {t.version} · {t.status==="active"?"Active in build":t.status}</small></article>)}</div></>}
 </div>;
}
export function OwnerSecurityStatus({supabase,ownerId}){
 const [state,setState]=useState({loading:true,error:false,level:null,verified:null});
 const [revision,setRevision]=useState(0);
 useEffect(()=>{let alive=true;if(!ownerId)return;
 setState({loading:true,error:false,level:null,verified:null});
 (async()=>{try{const [assurance,factors]=await Promise.all([supabase.auth.mfa.getAuthenticatorAssuranceLevel(),supabase.auth.mfa.listFactors()]);
 if(assurance.error||factors.error||!assurance.data||!Array.isArray(factors.data?.totp))throw Error("security_unavailable");
 if(alive)setState({loading:false,error:false,level:assurance.data.currentLevel,verified:factors.data.totp.some(f=>f.status==="verified")});
 }catch{if(alive)setState({loading:false,error:true,level:null,verified:null});}})();
 return()=>{alive=false;};},[supabase,ownerId,revision]);
 return <div className="bhavishya-existing-module"><h1>Settings &amp; security</h1><p>Owner account security and session status. Affiliate financial operations require verified MFA.</p>
 {state.loading?<p role="status">Checking session…</p>:state.error?<p role="alert">Security status unavailable.</p>:<div className="bhavishya-module-grid"><article className="bhavishya-existing-card"><h2>Current assurance</h2><p>{state.level==="aal2"?"MFA verified for this session":state.level==="aal1"?"Password or primary sign-in only":"Unavailable"}</p></article><article className="bhavishya-existing-card"><h2>Authenticator</h2><p>{state.verified?"Verified authenticator available":"No verified authenticator. Set one up below."}</p></article></div>}
 {!state.loading&&!state.error&&state.level!=="aal2"&&ownerId?<OwnerAuthenticatorSetup key={ownerId} supabase={supabase} ownerId={ownerId} hasVerifiedFactor={state.verified} onVerified={()=>setRevision(v=>v+1)}/>:null}
 <button type="button" className="bhavishya-secondary" disabled={state.loading} onClick={()=>setRevision(v=>v+1)}>Refresh security status</button></div>;
}
export function OwnerServiceStatus({summary,onRefresh}){
 return <div className="bhavishya-existing-module"><h1>System health</h1><p>Connection status from the existing owner-authorized inventory service. Not an infrastructure uptime monitor.</p><div className="bhavishya-module-grid">
 <article className="bhavishya-existing-card"><h2>Owner inventory service</h2><p role="status">{summary.error?"Unavailable":summary.updatedAt?"Connected":"Checking…"}</p><small>{summary.updatedAt?"Last successful read: "+new Date(summary.updatedAt).toLocaleString():"No verified response yet"}</small></article>
 <article className="bhavishya-existing-card"><h2>Hosting &amp; payments</h2><p>Provider health is not connected to this workspace. No uptime or payment status is inferred.</p></article></div><button type="button" className="bhavishya-secondary" onClick={onRefresh}>Refresh service check</button></div>;
}
