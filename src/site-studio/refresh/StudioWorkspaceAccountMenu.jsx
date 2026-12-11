import React, { useEffect, useRef } from "react";
import { AlertCircle, ArrowRight, Bell, CheckCircle2, LogOut, Settings } from "lucide-react";
import {refundNotificationCopy} from "../finance-v2/refund-notifications-model.js";

export function StudioWorkspaceAccountMenu({ email, error, notice, updatesOpen, profileOpen, onToggleUpdates, onToggleProfile, onOpenProfile, onSignOut,refundUpdates,onOpenRefunds }) {
  const menuRef = useRef(null);
  const updatesRef = useRef(null);
  const profileRef = useRef(null);
  useEffect(() => {
    if (!updatesOpen && !profileOpen) return;
    const dismiss = (event) => {
      if (event.type === "pointerdown" && menuRef.current?.contains(event.target)) return;
      if (event.type === "keydown" && event.key !== "Escape") return;
      if (updatesOpen) onToggleUpdates();
      else if (profileOpen) onToggleProfile();
      if (event.type === "keydown") (updatesOpen ? updatesRef : profileRef).current?.focus();
    };
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("keydown", dismiss);
    return () => { document.removeEventListener("pointerdown", dismiss); document.removeEventListener("keydown", dismiss); };
  }, [updatesOpen, profileOpen, onToggleUpdates, onToggleProfile]);
  const initials = String(email || "U").split("@")[0].split(/[._\\s-]+/).filter(Boolean).slice(0, 2).map((part) => part[0].toUpperCase()).join("") || "U";
  const updateCount = Number(Boolean(notice)) + Number(Boolean(error)) + (refundUpdates?.unread??0);
  const refundRows=refundUpdates?.rows??[];
  return (
    <div ref={menuRef} className="studio-reference-header-tools bmw-account-tools">
      <div className="studio-reference-popover-wrap">
        <button ref={updatesRef} className="studio-reference-icon-button" type="button" aria-label="Workspace updates" aria-expanded={updatesOpen} onClick={onToggleUpdates}>
          <Bell size={18}/>{updateCount > 0 ? <span className="studio-reference-notification-dot"/> : null}
        </button>
        {updatesOpen ? <section className="studio-reference-popover studio-reference-updates" aria-label="Workspace updates">
          <div className="studio-reference-popover-heading"><strong>Workspace updates</strong><span>{updateCount ? updateCount + (updateCount === 1 ? " update" : " updates") : refundUpdates?.enabled&&(refundUpdates.error||refundUpdates.rows===null)?"Checking refund activity":refundRows.length?"Recent activity":"All caught up"}</span></div>
          {error ? <div className="studio-reference-update-item is-error"><AlertCircle size={17}/><div><strong>Something needs attention</strong><p>{error}</p></div></div> : null}
          {notice ? <div className="studio-reference-update-item"><CheckCircle2 size={17}/><div><strong>Latest update</strong><p>{notice}</p></div></div> : null}
          {refundUpdates?.enabled&&<div className="studio-reference-refund-updates"><strong>Refund activity · Test Mode</strong>{refundUpdates.error?<p role="status">Refund updates unavailable. Open Billing to check the request.</p>:refundUpdates.rows===null?<p>Checking refund updates…</p>:refundRows.length===0?<p>No recent refund activity.</p>:refundRows.slice(0,3).map(row=>{const copy=refundNotificationCopy(row);return <div className="studio-reference-update-item" key={row.request_id+":"+row.event}><Bell size={16}/><div><strong>{copy.title}</strong><p>{copy.body}</p><small>{new Date(row.occurred_at).toLocaleString("en-IN")}</small></div></div>;})}<button type="button" className="studio-secondary" onClick={onOpenRefunds}>Open billing &amp; refund status <ArrowRight size={14}/></button></div>}
          {!error && !notice && !refundUpdates?.enabled ? <div className="studio-reference-empty-update"><CheckCircle2 size={22}/><strong>You're all caught up</strong><p>Website and account updates will appear here when available.</p></div> : null}
        </section> : null}
      </div>
      <div className="studio-reference-popover-wrap">
        <button ref={profileRef} className="studio-reference-avatar" type="button" aria-label="Account profile" aria-expanded={profileOpen} onClick={onToggleProfile}>{initials}</button>
        {profileOpen ? <section className="studio-reference-popover studio-reference-profile" aria-label="Account menu">
          <div className="studio-reference-profile-person"><span>{initials}</span><div><strong>My account</strong><p title={email}>{email}</p></div></div>
          <button type="button" onClick={onOpenProfile}><Settings size={16}/> Profile &amp; security <ArrowRight size={14}/></button>
          <button type="button" onClick={onSignOut}><LogOut size={16}/> Sign out <ArrowRight size={14}/></button>
        </section> : null}
      </div>
    </div>
  );
}
