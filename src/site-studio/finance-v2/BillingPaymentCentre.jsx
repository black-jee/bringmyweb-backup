import React from "react";
import {ReceiptText,Undo2,ContactRound,Headset,ChevronRight} from "lucide-react";
export default function BillingPaymentCentre({openPayment,onIdentity,onSupport,disabled}){
 const rows=[{Icon:ReceiptText,title:"Payment history",note:"Payments and receipts",action:()=>openPayment()},{Icon:Undo2,title:"Refunds",note:"Requests and refund status",action:()=>openPayment("all","refunds")},...(onIdentity?[{Icon:ContactRound,title:"Billing information",note:"Your billing details",action:onIdentity}]:[]),...(onSupport?[{Icon:Headset,title:"Payment support",note:"Get help with a payment",action:onSupport,disabled}]:[])];
 return <section className="bmw-payment-centre" aria-label="Payment centre"><h2>Payment centre</h2><div className="bmw-payment-menu">{rows.map(({Icon,title,note,action,disabled})=><button key={title} type="button" disabled={disabled} onClick={action}><span aria-hidden="true"><Icon size={19}/></span><div><strong>{title}</strong><small>{note}</small></div><ChevronRight size={16} aria-hidden="true"/></button>)}</div></section>;
}
