// Test-only, dependency-injected verifier. No automatic financial actions.
const kinds=Object.freeze({created:"open",action_required:"open",under_review:"under_review",won:"won",lost:"lost",closed:"closed"});
const id=(x,prefix)=>typeof x==="string"&&new RegExp("^"+prefix+"_[A-Za-z0-9_-]{1,120}$").test(x);
const money=(x,min,max)=>Number.isSafeInteger(x)&&x>=min&&x<=max;
const bytes=x=>new TextEncoder().encode(x);
const hex=x=>Array.from(new Uint8Array(x),n=>n.toString(16).padStart(2,"0")).join("");
const fail=code=>{throw new Error(code)};
export async function verifyCommercialTestDispute({raw,signature,eventId,config,fetchImpl=fetch,now=Date.now()}){
 if(config?.enabled!==true||config.mode!=="test"||!id(config.accountId,"acc")||
 typeof config.keyId!=="string"||!/^rzp_test_[A-Za-z0-9]+$/.test(config.keyId)||
 typeof config.keySecret!=="string"||!config.keySecret||typeof config.webhookSecret!=="string"||!config.webhookSecret)
 fail("dispute_ingestion_disabled");
 if(!(raw instanceof Uint8Array)||raw.byteLength<1||raw.byteLength>262144||
 typeof signature!=="string"||!/^[a-f0-9]{64}$/i.test(signature)||
 typeof eventId!=="string"||!/^[A-Za-z0-9_-]{1,200}$/.test(eventId))fail("dispute_request_invalid");
 const key=await crypto.subtle.importKey("raw",bytes(config.webhookSecret),{name:"HMAC",hash:"SHA-256"},false,["verify"]);
 const sig=Uint8Array.from(signature.match(/../g),s=>parseInt(s,16));
 if(!await crypto.subtle.verify("HMAC",key,sig,raw))fail("dispute_signature_invalid");
 let event;try{event=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(raw));}catch{fail("dispute_payload_invalid");}
 const kind=typeof event?.event==="string"&&event.event.startsWith("payment.dispute.")?event.event.slice(16):"";
 const d=event?.payload?.dispute?.entity,p=event?.payload?.payment?.entity;
 if(event?.entity!=="event"||event.account_id!==config.accountId||!Object.hasOwn(kinds,kind)||
 d?.entity!=="dispute"||p?.entity!=="payment"||!id(d.id,"disp")||!id(p.id,"pay")||
 d.payment_id!==p.id||!id(p.order_id,"order")||p.currency!=="INR"||d.currency!=="INR"||
 p.captured!==true||!["captured","refunded"].includes(p.status)||!money(p.amount,1,10000000)||
 !money(d.amount,1,p.amount)||!money(d.amount_deducted,0,p.amount)||d.status!==kinds[kind]||
 !Number.isSafeInteger(event.created_at)||event.created_at<1||event.created_at*1000>now)
 fail("dispute_payload_invalid");
 const headers={Authorization:"Basic "+btoa(config.keyId+":"+config.keySecret),Accept:"application/json"};
 async function get(path){
   let res;try{res=await fetchImpl("https://api.razorpay.com/v1/"+path,{method:"GET",headers,redirect:"error",signal:AbortSignal.timeout(10000)});}catch{fail("dispute_provider_unavailable");}
   if(!res.ok)fail("dispute_provider_unavailable");
   try{return await res.json();}catch{fail("dispute_provider_invalid");}
 }
 const [fd,fp,fo]=await Promise.all([get("disputes/"+d.id),get("payments/"+p.id),get("orders/"+p.order_id)]);
 // Current provider status may differ from a valid delayed historical event.
 // Authenticate identity and currency; preserve the signed event's state.
 if(fd?.entity!=="dispute"||fd.id!==d.id||fd.payment_id!==p.id||fd.currency!=="INR"||fd.amount!==d.amount||
 fp?.entity!=="payment"||fp.id!==p.id||fp.order_id!==p.order_id||fp.currency!=="INR"||fp.amount!==p.amount||
 fp.captured!==true||!["captured","refunded"].includes(fp.status)||
 fo?.entity!=="order"||fo.id!==p.order_id||fo.currency!=="INR"||fo.amount!==p.amount||
 fo.status!=="paid"||fo.amount_paid!==p.amount)fail("dispute_provider_identity_mismatch");
 const digest=hex(await crypto.subtle.digest("SHA-256",raw));
 // Header is not part of the signed body. Bind idempotency to signed bytes
 // so a modified delivery header cannot manufacture an extra financial event.
 return {p_mode:"test",p_event:"sha256:"+digest,p_dispute:d.id,p_payment:p.id,p_order:p.order_id,
 p_capture:p.amount,p_amount:d.amount,p_deducted:d.amount_deducted,p_currency:"INR",
 p_kind:kind,p_status:d.status,p_event_at:new Date(event.created_at*1000).toISOString(),p_hash:digest};
}
