import React, { useEffect, useRef, useState } from "react";
import { X, Pencil, ShieldCheck } from "lucide-react";
import "./website-action-dialog.css";

export default function WebsiteActionDialog({ action, onCancel, onConfirm, busy }) {
  const dialogRef = useRef(null);
  const submitted = useRef(false);
  const [name, setName] = useState(action.site?.name || "");
  const rename = action.kind === "rename";
  const planSwitch = action.kind === "plan-switch";
  const valid = !rename || (name.trim().length > 0 && name.trim().length <= 80);
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const previous = document.activeElement;
    dialog.showModal();
    return () => {
      dialog.close();
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus();
    };
  }, []);
  const submit = (event) => {
    event.preventDefault();
    if (busy || submitted.current || !valid) return;
    submitted.current = true;
    onConfirm(rename ? name.trim() : null);
  };
  const cancel = (event) => {
    event?.preventDefault();
    if (!busy && !submitted.current) onCancel();
  };
  return <dialog ref={dialogRef} className="bmw-website-action-dialog" aria-labelledby="bmw-action-title" aria-describedby="bmw-action-description" onCancel={cancel}>
    <form onSubmit={submit}>
      <div className="bmw-action-heading">
        <span className="bmw-action-icon">{rename ? <Pencil size={21}/> : <ShieldCheck size={21}/>}</span>
        <button type="button" aria-label="Close dialog" className="bmw-action-close" onClick={cancel} disabled={busy}><X size={19}/></button>
      </div>
      <h2 id="bmw-action-title">{rename ? "Rename website" : planSwitch ? "Switch publishing plan?" : "Make website private?"}</h2>
      {rename&&<p className="bmw-deletion-site-name">{action.site.name}</p>}
      <p id="bmw-action-description">{rename ? "Choose a new name for your workspace. Your public link and saved content will remain unchanged." : planSwitch ? "Switch to " + action.plan.label + " for ₹" + action.plan.amountRupees + "? If the earlier payment arrives later, support will review it for a manual refund." : "Visitors will no longer be able to open the public link for " + action.site.name + ". Your saved website will remain in your workspace. Your original plan validity continues; making it private does not trigger a refund or an additional charge."}</p>
      {rename && <label className="bmw-action-field">Website name<input autoFocus value={name} maxLength={80} required onChange={event=>setName(event.target.value)} disabled={busy}/><small>{name.length}/80 characters</small></label>}
      <div className="bmw-action-buttons">
        <button type="button" autoFocus={!rename} onClick={cancel} disabled={busy}>Cancel</button>
        <button type="submit" className={rename || planSwitch ? "bmw-action-primary" : "bmw-action-danger"} disabled={busy || !valid}>{rename ? "Save name" : planSwitch ? "Switch plan" : "Make private"}</button>
      </div>
    </form>
  </dialog>;
}
