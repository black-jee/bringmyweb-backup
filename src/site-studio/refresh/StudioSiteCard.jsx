import React, { useEffect, useRef, useState } from "react";
import { ArrowRight, Bell, Check, ChevronRight, Clock3, CreditCard, ExternalLink, Globe2, LifeBuoy, MoreHorizontal, Trash2 } from "lucide-react";
import "../reconstruction/library.css";
import "../reconstruction/collection-cards.css";
import {publicationPresentation} from "../legal/publication-recovery.js";
import {mySitesCardPresentation} from "./my-sites-card-presentation.js";
export function StudioSiteCard({ site, Preview, loadPreview, previewRevision, busy, enquiryCount, onEdit, onPreview, onCopyLink, onOpenEnquiries, showEnquiries=false, onUnpublish, onRename, onDelete, onBilling, onReport, formatUpdatedAt, templateName, access, payment, onManage, onPaymentHistory, onRefreshStatus, statusLoading=false }) {
 const presentation=publicationPresentation(site),published=presentation.live, countReady=Number.isSafeInteger(enquiryCount)&&enquiryCount>=0;
 const view=mySitesCardPresentation(site,access,payment);
 const menu=useRef(null);
 const [copyFeedback,setCopyFeedback]=useState(null);
 const [menuOpen,setMenuOpen]=useState(false);
 const copyGeneration=useRef(0),copyLock=useRef(false);
 useEffect(()=>{copyGeneration.current++;copyLock.current=false;setCopyFeedback(null);return()=>{copyGeneration.current++;copyLock.current=false;};},[site.id,site.slug,published]);
 const copyLink=async()=>{
  if(!published||!site.slug||busy||copyLock.current)return;
  copyLock.current=true;
  const generation=++copyGeneration.current,slug=site.slug;
  setCopyFeedback({slug,status:"copying"});
  try{
   const copied=await onCopyLink(site.slug);
   if(copyGeneration.current===generation)setCopyFeedback({slug,status:copied===true?"copied":"unavailable"});
  }catch{if(copyGeneration.current===generation)setCopyFeedback({slug,status:"unavailable"});}
  finally{if(copyGeneration.current===generation)copyLock.current=false;}
 };
 const feedback=published&&copyFeedback?.slug===site.slug?copyFeedback.status:null;
 const showPaymentHistory=()=>onPaymentHistory?onPaymentHistory(site):onBilling(site);
 const showPlans=()=>onManage?onManage(site):onBilling(site);
 useEffect(()=>{if(!menuOpen)return;const close=e=>{if(menu.current?.open&&!menu.current.contains(e.target))menu.current.open=false;};const key=e=>{if(e.key==="Escape"&&menu.current?.open){menu.current.open=false;menu.current.querySelector("summary")?.focus();}};document.addEventListener("pointerdown",close);document.addEventListener("keydown",key);return()=>{document.removeEventListener("pointerdown",close);document.removeEventListener("keydown",key);};},[menuOpen]);
 const act=fn=>()=>{if(menu.current){menu.current.open=false;menu.current.querySelector("summary")?.focus();}fn();};
 return <article className="bmw-library-card effortless-site-card" data-site-id={site.id}>
  <header className="effortless-card-heading"><div className="effortless-card-identity"><h2 title={site.name}>{site.name}</h2>{templateName&&<p className="effortless-card-template">{templateName}</p>}</div><details ref={menu} className="bmw-library-more" onToggle={e=>setMenuOpen(e.currentTarget.open)}><summary aria-label={"More actions for "+site.name}><MoreHorizontal size={18}/><span>More</span></summary><div className="bmw-library-menu"><button type="button" disabled={busy} onClick={act(()=>onRename(site))}>Rename</button>{site.status==="published"&&site.slug&&<><button type="button" disabled={busy} onClick={act(()=>onUnpublish(site))}>Make website private</button></>}{onReport&&<button type="button" disabled={busy} onClick={act(()=>onReport(site))}><LifeBuoy size={15}/> Report a problem</button>}{onDelete&&<button type="button" className="bmw-library-delete-action" disabled={busy} onClick={act(()=>onDelete(site))}><Trash2 size={15}/> Delete website…</button>}</div></details></header>
  <div className="bmw-library-art"><div className="effortless-preview-frame"><Preview site={site} loadPreview={loadPreview} previewRevision={previewRevision}/></div>{showEnquiries&&onOpenEnquiries&&<button type="button" className="bmw-art-enquiries" title="View total enquiries" onClick={()=>onOpenEnquiries(site)} disabled={busy} aria-label={"Open enquiries for "+site.name+(countReady?", "+enquiryCount+" total":"")}><Bell size={16}/><span>{countReady?enquiryCount:"—"}</span></button>}</div>
  <div className="bmw-library-body"><div className="effortless-card-status"><span className={"bmw-site-state"+(published?" is-live":"")}>{presentation.label}</span></div><p className="effortless-status-detail">{view.detail}</p>{view.accessNote&&<p className="effortless-status-detail">{view.accessNote}</p>}{view.attention&&<p className="effortless-status-detail" role="status">{view.attention}</p>}<div className="bmw-library-meta">{site.slug&&<span title={"/site/"+site.slug}><Globe2 size={14}/><span>{site.slug}</span></span>}<span><Clock3 size={14}/> Updated {formatUpdatedAt(site.updated_at)}</span></div>
  <div className={"bmw-library-actions"+(view.emphasize?" effortless-attention-action":"")}><button type="button" className="bmw-library-edit" onClick={()=>onEdit(site)} disabled={busy}>Edit website <ArrowRight size={15}/></button>
  {view.action!=="open"&&<button type="button" className="effortless-next-action" onClick={()=>view.action==="billing"?showPaymentHistory():view.action==="manage"&&onManage?onManage(site):view.action==="refresh"&&onRefreshStatus?onRefreshStatus():onPreview(site)} disabled={busy||(view.action==="refresh"&&statusLoading)}>{view.action==="refresh"&&statusLoading?"Checking status…":view.label}</button>}
  {published&&site.slug&&<div className="bmw-library-public-actions"><a className={view.action==="open"?"effortless-open-action":undefined} href={"/site/"+site.slug} target="_blank" rel="noreferrer"><ExternalLink size={15}/> Open website</a><button type="button" onClick={copyLink} disabled={busy||feedback==="copying"}>{feedback==="copied"?<><Check size={15}/> Link copied</>:feedback==="copying"?"Copying…":"Copy website link"}</button></div>}
  {published&&site.slug&&<div className="effortless-copy-feedback" role="status">{feedback==="copied"?"Website link copied.":feedback==="unavailable"?<>Copy is unavailable. Select this link: <a href={"/site/"+site.slug} target="_blank" rel="noreferrer">{window.location.origin+"/site/"+site.slug}</a></>:null}</div>}
  {view.action!=="preview"&&<button className="effortless-private-preview" type="button" onClick={()=>onPreview(site)} disabled={busy}>Preview</button>}
  </div><div className="bmw-library-support-actions"><button type="button" onClick={showPlans} disabled={busy}><CreditCard size={17}/><span className="effortless-management-copy"><strong>Billing &amp; plans</strong><small>{onManage?"Publishing access for this website":"View account billing"}</small></span><ChevronRight size={16}/></button><button type="button" onClick={showPaymentHistory} disabled={busy}><Clock3 size={17}/><span className="effortless-management-copy"><strong>Payment history</strong><small>{onPaymentHistory?"Payments for this website":"View all payment records"}</small></span><ChevronRight size={16}/></button>{showEnquiries&&onOpenEnquiries&&<button type="button" onClick={()=>onOpenEnquiries(site)} disabled={busy}><Bell size={17}/><span className="effortless-management-copy"><strong>View enquiries</strong><small>{countReady?enquiryCount+" total enquiries":"Count unavailable"}</small></span><ChevronRight size={16}/></button>}</div></div>
 </article>;
}
