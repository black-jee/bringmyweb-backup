import React from "react";
import { AlertCircle, ArrowRight, Bell, CheckCircle2, LogOut, Settings } from "lucide-react";

export function StudioWorkspaceAccountMenu({ email, error, notice, updatesOpen, profileOpen, onToggleUpdates, onToggleProfile, onOpenProfile, onSignOut }) {
  const initials = String(email || "U").split("@")[0].split(/[._\\s-]+/).filter(Boolean).slice(0, 2).map((part) => part[0].toUpperCase()).join("") || "U";
  const updateCount = Number(Boolean(notice)) + Number(Boolean(error));
  return (
    <div className="studio-reference-header-tools">
      <div className="studio-reference-popover-wrap">
        <button className="studio-reference-icon-button" type="button" aria-label="Workspace updates" aria-expanded={updatesOpen} onClick={onToggleUpdates}>
          <Bell size={18}/>{updateCount > 0 ? <span className="studio-reference-notification-dot"/> : null}
        </button>
        {updatesOpen ? <section className="studio-reference-popover studio-reference-updates" aria-label="Workspace updates">
          <div className="studio-reference-popover-heading"><strong>Workspace updates</strong><span>{updateCount ? updateCount + (updateCount === 1 ? " update" : " updates") : "All caught up"}</span></div>
          {error ? <div className="studio-reference-update-item is-error"><AlertCircle size={17}/><div><strong>Something needs attention</strong><p>{error}</p></div></div> : null}
          {notice ? <div className="studio-reference-update-item"><CheckCircle2 size={17}/><div><strong>Latest update</strong><p>{notice}</p></div></div> : null}
          {!error && !notice ? <div className="studio-reference-empty-update"><CheckCircle2 size={22}/><strong>You're all caught up</strong><p>Website and account updates will appear here when available.</p></div> : null}
        </section> : null}
      </div>
      <div className="studio-reference-popover-wrap">
        <button className="studio-reference-avatar" type="button" aria-label="Account profile" aria-expanded={profileOpen} onClick={onToggleProfile}>{initials}</button>
        {profileOpen ? <section className="studio-reference-popover studio-reference-profile" aria-label="Account menu">
          <div className="studio-reference-profile-person"><span>{initials}</span><div><strong>My account</strong><p title={email}>{email}</p></div></div>
          <button type="button" onClick={onOpenProfile}><Settings size={16}/> Profile &amp; security <ArrowRight size={14}/></button>
          <button type="button" onClick={onSignOut}><LogOut size={16}/> Sign out <ArrowRight size={14}/></button>
        </section> : null}
      </div>
    </div>
  );
}
