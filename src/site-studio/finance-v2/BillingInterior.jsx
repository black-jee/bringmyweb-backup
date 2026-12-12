import React from "react";
import {ArrowLeft,Headset,ReceiptText,Undo2,ShieldCheck,ChevronRight} from "lucide-react";
// Hide, never unmount, financial panels when navigating within Billing.
export function BillingPane({id,active,children,onBack,label,className=""}){
 return <div id={id} tabIndex={-1} role="region" aria-label={label} className={"bmw-interior "+className} hidden={!active} style={!active?{display:"none"}:undefined}>
  <button type="button" className="studio-secondary bmw-pass-back bmw-interior-back" onClick={onBack}><ArrowLeft size={16} aria-hidden="true"/>Back to payment centre</button>
  {children}
 </div>;
}
export function BillingSupportEntry({onPayments,onRefunds,onSupport,disabled}){
 const options=[{Icon:ReceiptText,title:"Payment not confirmed",detail:"Check the original order before paying again.",action:onPayments},{Icon:Undo2,title:"Refund or refund status",detail:"Review existing requests and verified payments.",action:onRefunds},{Icon:Headset,title:"Contact payment support",detail:"Ask about a charge, receipt or billing details.",action:onSupport}];
 return <section className="bmw-interior-support" aria-label="Payment support options"><header className="bmw-interior-heading"><h2>Payment support</h2><p>Choose the help you need.</p></header><div className="bmw-payment-menu">{options.map(({Icon,title,detail,action})=><button key={title} type="button" disabled={disabled} onClick={action}><span aria-hidden="true"><Icon size={19}/></span><div><strong>{title}</strong><small>{detail}</small></div><ChevronRight size={16} aria-hidden="true"/></button>)}</div><p className="bmw-interior-note"><ShieldCheck size={16} aria-hidden="true"/>Never share passwords, OTPs or card details.</p></section>;
}
