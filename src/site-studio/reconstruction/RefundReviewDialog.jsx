import React, { useEffect, useRef, useState } from "react";
import { normalizeRefundReason } from "../refund-review-ui.js";
import "./website-action-dialog.css";

export default function RefundReviewDialog({ onCancel, onSubmit }) {
  const ref = useRef(null);
  const submitted = useRef(false);
  const [reason, setReason] = useState("");
  const valid = normalizeRefundReason(reason);
  useEffect(() => {
    const dialog = ref.current;
    const previous = document.activeElement;
    dialog.showModal();
    return () => {
      dialog.close();
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus();
    };
  }, []);
  const cancel = event => { event?.preventDefault(); if (!submitted.current) onCancel(); };
  return <dialog ref={ref} className="bmw-website-action-dialog" aria-labelledby="bmw-refund-title" aria-describedby="bmw-refund-description" onCancel={cancel}>
    <form onSubmit={event=>{event.preventDefault();if (!valid || submitted.current) return;submitted.current=true;onSubmit(valid);}}>
      <h2 id="bmw-refund-title">Request refund review</h2>
      <p id="bmw-refund-description">This is a manual review, not an automatic refund. Do not include passwords, OTPs, card details or other sensitive information.</p>
      <label className="bmw-action-field">Describe your issue<textarea autoFocus required minLength={10} maxLength={1000} rows={5} value={reason} onChange={event=>setReason(event.target.value)}/><small>{reason.length}/1000 characters · minimum 10</small></label>
      <div className="bmw-action-buttons"><button type="button" onClick={cancel}>Cancel</button><button className="bmw-action-primary" type="submit" disabled={!valid}>Request review</button></div>
    </form>
  </dialog>;
}
