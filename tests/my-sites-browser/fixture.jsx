import React,{useState} from "react";
import {createRoot} from "react-dom/client";
import {Search,X,LayoutGrid,List,RefreshCw,LayoutDashboard,Plus,Globe2} from "lucide-react";
import {StudioRefreshShell} from "../../src/site-studio/refresh/StudioRefreshShell.jsx";
import {StudioSitesOverview} from "../../src/site-studio/refresh/StudioSitesOverview.jsx";
import {StudioSiteCard} from "../../src/site-studio/refresh/StudioSiteCard.jsx";
import {useMySitesCardStatus} from "../../src/site-studio/refresh/use-my-sites-card-status.js";
import {StudioWorkspaceAccountMenu} from "../../src/site-studio/refresh/StudioWorkspaceAccountMenu.jsx";
import WebsiteActionDialog from "../../src/site-studio/reconstruction/WebsiteActionDialog.jsx";
import {publicationPresentation} from "../../src/site-studio/legal/publication-recovery.js";
import {showSiteResponseInbox} from "../../src/site-studio/refresh/site-enquiry-access.js";
import {TemplateShowcaseCarousel} from "../../src/site-studio/packages/TemplateShowcaseCarousel.jsx";
import {getSiteStudioTemplate} from "../../src/site-studio/packages/registry.js";
import "../../src/site-studio/site-studio-app.css";
import "../../src/site-studio/refresh/studio-refresh-theme.css";
import "../../src/site-studio/familiar-flow-system.css";
import "../../src/site-studio/refresh/everyday-flow-theme.css";
import "../../src/site-studio/reconstruction/private-preview.css";
import "../../src/site-studio/refresh/effortless-my-sites.css";
const bio="tpl_biostudio_v1",skill="tpl_skillbridge_education_v1";
const records=[
 {id:"a",name:"The Everyday Store",slug:"everyday-store",status:"published",legalPublicationStatus:"live",pkg:bio,updated_at:"2026-12-12",count:0},
 {id:"b",name:"The Learning Studio",slug:"learning-studio",status:"draft",legalPublicationStatus:"private",pkg:skill,updated_at:"2026-12-11",count:12},
 {id:"c",name:"A very long business website name for narrow-screen and text wrapping validation",slug:"long-website-address-with-many-words-and-no-spaces",status:"published",legalPublicationStatus:"unknown",pkg:bio,updated_at:"2026-12-10",count:null}
];
const params=new URLSearchParams(location.search),scenario=params.get("scenario")||"multi";
const stats=window.mySitesFixture={calls:[],copyOk:true,reads:0,completed:0,active:0,max:0,cancelled:0};
const perfClient={rpc(name,args){stats.reads++;return {abortSignal:signal=>new Promise((resolve,reject)=>{
 stats.active++;stats.max=Math.max(stats.max,stats.active);
 let settled=false;const done=()=>{if(settled)return false;settled=true;stats.active--;signal.removeEventListener("abort",cancel);return true;};
 const cancel=()=>{if(done()){clearTimeout(timer);stats.cancelled++;reject(new Error("aborted"));}};
 const timer=setTimeout(()=>{if(done()){stats.completed++;resolve({data:name==="finance_v2_my_history"?{rows:[{project_id:"b",status:"payment_pending"}]}:{entitlement_status:"active",entitlement_type:"paid",expires_at:"2099-01-01T00:00:00Z"}});}},350);
 signal.addEventListener("abort",cancel,{once:true});if(signal.aborted)cancel();
})};}};
const validateHistory=data=>data;

const record=(name,site)=>stats.calls.push([name,site?.id??site]);
const templates=Object.fromEntries([bio,skill].map(id=>{const pkg=getSiteStudioTemplate(id);return [id,{...pkg,preview:{...pkg.preview,fontStylesheet:undefined}}]}));
const emptyAssets={};
function Preview({site}){
 const pkg=templates[site.pkg];
 return <div className="studio-site-thumbnail-preview" role="group" aria-label={"Saved website section showcase for "+site.name}>{site.id==="c"?<div className="studio-site-thumbnail-placeholder effortless-preview-fallback" role="status"><Globe2 size={28}/><strong>Website preview unavailable</strong><span>You can still try opening the editor or preview.</span></div>:<TemplateShowcaseCarousel templatePackage={pkg} document={pkg.defaultDocument} assetUrls={emptyAssets} ariaLabel={site.name+" saved website sections"} loadOnView={false}/>}</div>;
}
function App(){
 const [sites,setSites]=useState(scenario==="empty"||scenario==="error"?[]:scenario==="single"?records.slice(0,1):records);
 const [siteSearch,setSiteSearch]=useState(""),[siteFilter,setSiteFilter]=useState("all"),[siteView,setSiteView]=useState("grid"),[siteSort,setSiteSort]=useState("recent"),[dialog,setDialog]=useState(null),[updates,setUpdates]=useState(false),[profile,setProfile]=useState(false);
 const [owner,setOwner]=useState("fixture-owner"),[revision,setRevision]=useState(0);
 const status=useMySitesCardStatus({client:perfClient,ownerId:owner,sites,revision,enabled:scenario==="perf"||scenario==="missing-draft",readAccess:true,readPayments:true,validateHistory});
 if(scenario==="perf"){stats.refresh=()=>setRevision(v=>v+1);stats.switchOwner=()=>setOwner(v=>v+"-next");}
 const error=scenario==="error"?"Could not load your websites.":"";
 const sortedSites=sites.filter(site=>(siteFilter==="all"||(siteFilter==="published"&&publicationPresentation(site).live)||(siteFilter==="draft"&&!publicationPresentation(site).live))&&(!siteSearch||[site.name,site.slug].some(v=>v.toLowerCase().includes(siteSearch.toLowerCase())))).sort((a,b)=>siteSort==="name"?a.name.localeCompare(b.name):siteSort==="oldest"?a.updated_at.localeCompare(b.updated_at):b.updated_at.localeCompare(a.updated_at));
 const published=sites.filter(s=>publicationPresentation(s).live).length;
 const loading=false,busy=false,loadSites=()=>record("refresh","all"),setScreen=name=>record("navigate",name);
 const search=(sites.length>0||siteSearch||loading)?<div className="studio-workspace-search studio-reference-search"><Search size={17}/><input aria-label="Search your sites by name or link" type="search" placeholder="Search websites" value={siteSearch} onChange={event=>setSiteSearch(event.target.value)}/>{siteSearch&&<button type="button" aria-label="Clear site search" onClick={()=>setSiteSearch("")}><X size={15}/></button>}</div>:null;
 return <StudioRefreshShell className="studio-my-sites-shell studio-everyday-flow-shell" activeScreen="sites" breadcrumb="My workspace" onNavigate={setScreen} onSignOut={()=>record("signout","owner")} search={search} actions={<StudioWorkspaceAccountMenu email="sample@example.invalid" updatesOpen={updates} profileOpen={profile} onToggleUpdates={()=>{setUpdates(v=>!v);setProfile(false);}} onToggleProfile={()=>{setProfile(v=>!v);setUpdates(false);}} onOpenProfile={()=>setScreen("profile")} onSignOut={()=>record("signout","owner")}/>}>
 {dialog&&<WebsiteActionDialog action={dialog} busy={false} onCancel={()=>setDialog(null)} onConfirm={name=>{record(dialog.kind,dialog.site);if(dialog.kind==="rename")setSites(s=>s.map(x=>x.id===dialog.site.id?{...x,name}:x));setDialog(null);}}/>}
 <section className="studio-dashboard studio-dashboard-v2 studio-reference-dashboard studio-my-sites-page">
 <StudioSitesOverview listUnavailable={Boolean(error)&&sites.length===0} sites={sites} totalSites={sites.length} publishedSites={published} draftSites={sites.length-published} totalEnquiries={sites.some(s=>s.count===null)?null:sites.reduce((n,s)=>n+s.count,0)} siteFilter={siteFilter} onFilterChange={setSiteFilter} onBrowseTemplates={()=>setScreen("templates")} busy={busy}/>
 {sites.length>0&&<div className="studio-reference-list-heading studio-my-sites-library-heading">
            <div className="effortless-library-summary"><p role="status">{sortedSites.length} of {sites.length} websites shown{siteFilter !== "all" ? " · " + (siteFilter === "published" ? "Published" : "Not confirmed live") : ""}</p></div>
            <div className="studio-workspace-list-tools studio-reference-list-tools">
              <div className="bmw-library-view" role="group" aria-label="Website layout"><button type="button" aria-label="Grid view" aria-pressed={siteView==="grid"} onClick={()=>setSiteView("grid")}><LayoutGrid size={17}/></button><button type="button" aria-label="List view" aria-pressed={siteView==="list"} onClick={()=>setSiteView("list")}><List size={17}/></button></div>
              <label className="studio-workspace-sort studio-reference-sort"><span>Sort</span><select aria-label="Sort websites" value={siteSort} onChange={(event)=>setSiteSort(event.target.value)}><option value="recent">Recently updated</option><option value="oldest">Oldest updated</option><option value="name">Name A–Z</option></select></label>
              <button className="studio-workspace-refresh studio-reference-refresh" type="button" onClick={()=>void loadSites()} disabled={loading} aria-label="Refresh websites" title="Refresh websites"><RefreshCw size={15}/><span>Refresh</span></button>
            </div>
          </div>}
 {sites.length>0&&error&&<div className="studio-alert studio-reference-alert" role="alert">{error} <button className="studio-secondary" type="button" onClick={()=>void loadSites()} disabled={loading}>Try again</button></div>}
 {sites.length?sortedSites.length?<div className={"studio-site-grid studio-site-grid-v2 studio-reference-site-grid"+(siteView==="list"?" bmw-library-list":"")}>
 {sortedSites.map(site=><StudioSiteCard key={site.id} site={site} templateName={templates[site.pkg].metadata.name} access={status.access[site.id]} payment={status.payments[site.id]} Preview={Preview} busy={busy} enquiryCount={site.count} onEdit={s=>record("edit",s)} onPreview={s=>record("preview",s)} onCopyLink={async slug=>{record("copy",slug);if(scenario==="perf")await new Promise(r=>setTimeout(r,350));return stats.copyOk;}} showEnquiries={showSiteResponseInbox({package_id:site.pkg},site.count)} onOpenEnquiries={s=>record("enquiries",s)} onRename={s=>setDialog({kind:"rename",site:s})} onUnpublish={s=>setDialog({kind:"unpublish",site:s})} onDelete={s=>record("delete",s)} onBilling={s=>record("billing",s)} onManage={scenario==="missing-draft"&&site.id==="b"?undefined:s=>record("manage",s)} onPaymentHistory={scenario==="missing-draft"&&site.id==="b"?undefined:s=>record("history",s)} onReport={s=>record("report",s)} onRefreshStatus={loadSites} formatUpdatedAt={v=>v}/>)}
 </div>:<div className="studio-empty studio-workspace-no-results studio-reference-empty"><div className="studio-empty-icon"><Search size={23}/></div><h2>No matching websites</h2><p>Try another name or change the selected status.</p><button className="studio-secondary" type="button" onClick={()=>{setSiteSearch("");setSiteFilter("all");}}>Clear search and filters</button></div>:<div className="studio-empty studio-reference-empty effortless-first-website"><div className="studio-empty-icon"><LayoutDashboard size={28}/></div>{error?<><h2>Website list unavailable</h2><p role="alert">{error}</p><p>Refresh before relying on your saved website list.</p></>:<><h2>Create your first website</h2><p>Choose a design, make it yours and go online when you’re ready.</p><button className="studio-primary effortless-create" type="button" onClick={()=>setScreen("templates")} disabled={busy}><Plus size={18}/> Create website</button></>}<button className="studio-secondary effortless-empty-refresh" type="button" onClick={()=>void loadSites()} disabled={loading}><RefreshCw size={15}/> Refresh websites</button></div>}
 </section></StudioRefreshShell>
}
createRoot(document.getElementById("root")).render(<App/>);
