import React, { useEffect, useState } from "react";
import { ArrowRight, CreditCard, LayoutDashboard, LifeBuoy, LogOut, Moon, Settings, Sparkles, Sun } from "lucide-react";
import "./studio-refresh-shell.css";

const CUSTOMER_SUPPORT_ENABLED = import.meta.env.VITE_SITE_CUSTOMER_SUPPORT_ENABLED === "true";

const NAV_ITEMS = [
  { id: "sites", label: "My Sites", Icon: LayoutDashboard },
  { id: "templates", label: "Templates", Icon: Sparkles },
  { id: "billing", label: "Billing", Icon: CreditCard },
  { id: "help", label: "Help & Feedback", Icon: LifeBuoy }
];

export function StudioRefreshShell({ activeScreen="sites", breadcrumb, onNavigate, onSignOut, search, primaryAction, actions, error, className="", children }) {
  return <main className={`studio-app studio-reference-shell studio-refresh-shell ${className}`}>
    <aside className="studio-refresh-sidebar" aria-label="Site Studio navigation">
      <a className="studio-refresh-brand" href="/" aria-label="BringMyWeb home" title="BringMyWeb">
        <span className="studio-refresh-brand-mark"><Sparkles size={19}/></span>
        <span className="studio-refresh-brand-copy"><strong>Bring My Web</strong><small>Studio Builder</small></span>
      </a>
      <nav className="studio-refresh-nav" aria-label="Workspace navigation">
        {NAV_ITEMS.filter(({id}) => id !== "help" || CUSTOMER_SUPPORT_ENABLED).map(({id,label,Icon})=><button key={id} type="button" className={activeScreen===id?"is-active":""} aria-current={activeScreen===id?"page":undefined} aria-label={label} title={label} onClick={()=>onNavigate?.(id)}><Icon size={19}/><span>{label}</span></button>)}
      </nav>
      <div className="studio-refresh-sidebar-bottom" aria-label="Account actions">
        <button type="button" className={activeScreen==="profile"?"is-active":""} aria-current={activeScreen==="profile"?"page":undefined} onClick={()=>onNavigate?.("profile")} aria-label="Profile and security" title="Profile & security"><Settings size={18}/><span>Profile &amp; security</span></button>
        <button type="button" onClick={onSignOut} aria-label="Sign out" title="Sign out"><LogOut size={18}/><span>Sign out</span></button>
      </div>
    </aside>
    <div className="studio-refresh-main">
      <header className="studio-refresh-topbar">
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
