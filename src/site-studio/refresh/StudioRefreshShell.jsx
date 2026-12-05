import React, { useEffect, useRef, useState } from "react";
import { ArrowRight, CreditCard, LayoutDashboard, LifeBuoy, LogOut, Menu, Settings, Sparkles, X } from "lucide-react";
import "./studio-refresh-shell.css";
import "../reconstruction/workspace-shell.css";

const CUSTOMER_SUPPORT_ENABLED = import.meta.env.VITE_SITE_CUSTOMER_SUPPORT_ENABLED === "true";

const NAV_ITEMS = [
  { id: "sites", label: "My Sites", Icon: LayoutDashboard },
  { id: "templates", label: "Templates", Icon: Sparkles },
  { id: "billing", label: "Billing", Icon: CreditCard },
  { id: "help", label: "Help & Feedback", Icon: LifeBuoy }
];

export function StudioRefreshShell({ activeScreen="sites", breadcrumb, onNavigate, onSignOut, search, primaryAction, actions, error, className="", children }) {
  const [menuOpen,setMenuOpen]=useState(false);
  const menuButton=useRef(null);
  const closeButton=useRef(null);
  const closeMenu=()=>{setMenuOpen(false);menuButton.current?.focus();};
  const navigate=(screen)=>{setMenuOpen(false);onNavigate?.(screen);};
  useEffect(()=>{if(!menuOpen)return;closeButton.current?.focus();const onKey=(event)=>{if(event.key==="Escape"){setMenuOpen(false);menuButton.current?.focus();}};window.addEventListener("keydown",onKey);return()=>window.removeEventListener("keydown",onKey);},[menuOpen]);
  return <main className={`studio-app studio-reference-shell studio-refresh-shell bmw-reconstructed-shell ${className}`}>
    {menuOpen && <button type="button" className="bmw-nav-backdrop" aria-label="Close navigation" onClick={closeMenu}/>}
    <aside id="bmw-workspace-navigation" className={`studio-refresh-sidebar ${menuOpen?"bmw-nav-open":""}`} aria-label="Site Studio navigation">
      <button ref={closeButton} type="button" className="bmw-nav-close" aria-label="Close navigation" onClick={closeMenu}><X size={20}/></button>
      <button type="button" className="studio-refresh-brand" onClick={()=>navigate("sites")} aria-label="BringMyWeb workspace" title="BringMyWeb">
        <span className="studio-refresh-brand-mark"><Sparkles size={19}/></span>
        <span className="studio-refresh-brand-copy"><strong>Bring My Web</strong><small>Studio Builder</small></span>
      </button>
      <div className="bmw-workspace-label"><span>MW</span><div><strong>My Workspace</strong><small>Your websites &amp; tools</small></div></div>
      <nav className="studio-refresh-nav" aria-label="Workspace navigation">
        {NAV_ITEMS.filter(({id}) => id !== "help" || CUSTOMER_SUPPORT_ENABLED).map(({id,label,Icon})=><button key={id} type="button" className={activeScreen===id?"is-active":""} aria-current={activeScreen===id?"page":undefined} aria-label={label} title={label} onClick={()=>navigate(id)}><Icon size={19}/><span>{label}</span></button>)}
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
