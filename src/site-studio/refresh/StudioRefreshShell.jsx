import React, { useEffect, useRef, useState } from "react";
import { ArrowRight, CreditCard, LayoutDashboard, LifeBuoy, LogOut, Menu, Settings, Sparkles, Users, X } from "lucide-react";
import "./studio-refresh-shell.css";
import "../reconstruction/workspace-shell.css";

const CUSTOMER_SUPPORT_ENABLED = import.meta.env.VITE_SITE_CUSTOMER_SUPPORT_ENABLED === "true";

const AFFILIATE_ENABLED = import.meta.env.VITE_SITE_AFFILIATE_ENABLED === "true";
const NAV_ITEMS = [
  { id: "sites", label: "My Sites", Icon: LayoutDashboard },
  { id: "templates", label: "Templates", Icon: Sparkles },
  { id: "billing", label: "Billing", Icon: CreditCard },
  { id: "affiliate", label: "Affiliate", Icon: Users },
  { id: "help", label: "Help & Feedback", Icon: LifeBuoy }
];

export function StudioRefreshShell({ activeScreen="sites", breadcrumb, onNavigate, onSignOut, search, primaryAction, actions, error, className="", children }) {
  const [menuOpen,setMenuOpen]=useState(false);
  const menuButton=useRef(null);
  const closeButton=useRef(null);
  const closeMenu=()=>{setMenuOpen(false);menuButton.current?.focus();};
  const navigate=(screen)=>{setMenuOpen(false);onNavigate?.(screen);};
  useEffect(()=>{
    if(!menuOpen)return;
    const drawer=document.getElementById("bmw-workspace-navigation");
    const mobile=window.matchMedia("(max-width:1023px)");
    const previousOverflow=document.body.style.overflow;
    const restoreFocus=()=>menuButton.current?.focus();
    const dismiss=()=>{setMenuOpen(false);restoreFocus();};
    const onResize=()=>{if(!mobile.matches)setMenuOpen(false);};
    const onKey=(event)=>{
      if(event.key==="Escape"){event.preventDefault();dismiss();return;}
      if(event.key!=="Tab"||!drawer||!mobile.matches)return;
      const controls=[...drawer.querySelectorAll('button:not([disabled]),a[href],input:not([disabled]),[tabindex="0"]')].filter(node=>node.getClientRects().length);
      if(!controls.length)return;
      const first=controls[0],last=controls[controls.length-1];
      if(event.shiftKey&&(document.activeElement===first||!drawer.contains(document.activeElement))){event.preventDefault();last.focus();}
      else if(!event.shiftKey&&(document.activeElement===last||!drawer.contains(document.activeElement))){event.preventDefault();first.focus();}
    };
    if(mobile.matches){document.body.style.overflow="hidden";closeButton.current?.focus();}
    window.addEventListener("keydown",onKey);
    mobile.addEventListener("change",onResize);
    return()=>{document.body.style.overflow=previousOverflow;window.removeEventListener("keydown",onKey);mobile.removeEventListener("change",onResize);};
  },[menuOpen]);
  return <main className={`studio-app studio-reference-shell studio-refresh-shell bmw-reconstructed-shell ${className}`}>
    {menuOpen && <button type="button" className="bmw-nav-backdrop" tabIndex={-1} aria-label="Close navigation" onClick={closeMenu}/>}
    <aside id="bmw-workspace-navigation" className={`studio-refresh-sidebar ${menuOpen?"bmw-nav-open":""}`} aria-label="Site Studio navigation" role={menuOpen?"dialog":undefined} aria-modal={menuOpen?true:undefined}>
      <button ref={closeButton} type="button" className="bmw-nav-close" aria-label="Close navigation" onClick={closeMenu}><X size={20}/></button>
      <button type="button" className="studio-refresh-brand" onClick={()=>navigate("sites")} aria-label="BringMyWeb workspace" title="BringMyWeb">
        <span className="studio-refresh-brand-mark"><Sparkles size={19}/></span>
        <span className="studio-refresh-brand-copy"><strong>Bring My Web</strong><small>Studio Builder</small></span>
      </button>
      <div className="bmw-workspace-label"><span>MW</span><div><strong>My Workspace</strong><small>Your websites &amp; tools</small></div></div>
      <nav className="studio-refresh-nav" aria-label="Workspace navigation">
        {NAV_ITEMS.filter(({id}) => (id !== "help" || CUSTOMER_SUPPORT_ENABLED) && (id !== "affiliate" || AFFILIATE_ENABLED)).map(({id,label,Icon})=><button key={id} type="button" className={activeScreen===id?"is-active":""} aria-current={activeScreen===id?"page":undefined} aria-label={label} title={label} onClick={()=>id==="affiliate"?window.location.assign("/studio?page=affiliate"):navigate(id)}><Icon size={19}/><span>{label}</span></button>)}
      </nav>
      <div className="studio-refresh-sidebar-bottom" aria-label="Account actions">
        <button type="button" className={activeScreen==="profile"?"is-active":""} aria-current={activeScreen==="profile"?"page":undefined} onClick={()=>navigate("profile")} aria-label="Profile and security" title="Profile & security"><Settings size={18}/><span>Profile &amp; security</span></button>
        <button type="button" onClick={onSignOut} aria-label="Sign out" title="Sign out"><LogOut size={18}/><span>Sign out</span></button>
      </div>
    </aside>
    <div className="studio-refresh-main">
      <header className="studio-refresh-topbar">
        <button ref={menuButton} type="button" className="bmw-nav-toggle" aria-label="Open navigation" aria-expanded={menuOpen} aria-controls="bmw-workspace-navigation" onClick={()=>setMenuOpen(v=>!v)}><Menu size={21}/></button>
        <div className="studio-refresh-breadcrumb"><span>Workspace</span><ArrowRight size={13}/><strong>{breadcrumb||"My Sites"}</strong></div>
        <div className="studio-refresh-header-tools">
          {search ? <div className="studio-refresh-search-slot">{search}</div> : null}
          {primaryAction ? <div className="studio-refresh-primary-slot">{primaryAction}</div> : null}
          {actions ? <div className="studio-refresh-actions-slot">{actions}</div> : null}
        </div>
      </header>
      {error ? <div className="studio-refresh-error" role="alert">{error}</div> : null}
      <div className="studio-refresh-content">{children}</div>
    </div>
  </main>;
}
