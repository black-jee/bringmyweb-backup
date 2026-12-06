import React, { useEffect, useRef } from "react";
import { CreditCard, AlertTriangle } from "lucide-react";
import "./website-action-dialog.css";

export default function PaymentConsentDialog({ request, onResolve }) {
  const ref = useRef(null);
  const cancelRef = useRef(null);
  const resolved = useRef(false);
  useEffect(() => {
    const dialog = ref.current;
    const previous = document.activeElement;
    dialog.showModal();
    cancelRef.current?.focus();
    return () => {
      dialog.close();
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus();
    };
  }, []);
  const resolve = (value) => {
    if (resolved.current) return;
    resolved.current = true;
    onResolve(value);
  };
  return <dialog ref={ref} className="bmw-website-action-dialog" aria-labelledby="bmw-payment-consent-title" aria-describedby="bmw-payment-consent-description" onCancel={event=>{event.preventDefault();resolve(false);}}>
    <form onSubmit={event=>{event.preventDefault();resolve(true);}}>
      <span className="bmw-action-icon">{request.kind === "discard" ? <AlertTriangle size={21}/> : <CreditCard size={21}/>}</span>
      <h2 id="bmw-payment-consent-title">{request.title}</h2>
      <p id="bmw-payment-consent-description" style={{whiteSpace:"pre-line"}}>{request.message}</p>
      <div className="bmw-action-buttons">
        <button ref={cancelRef} type="button" onClick={()=>resolve(false)}>Cancel</button>
        <button type="submit" className={request.kind === "discard" ? "bmw-action-danger" : "bmw-action-primary"}>{request.kind === "discard" ? "Discard changes" : "Approve amount"}</button>
      </div>
    </form>
  </dialog>;
}
