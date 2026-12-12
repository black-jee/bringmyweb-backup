// Server-only proposal. No global fetch, key discovery, or live binding.
// Supported generateContent REST interface; evaluate migration to Interactions before activation.
import {resolveSelection} from "./intent.mjs";
const endpoint="https://generativelanguage.googleapis.com/v1beta/models/";
const models=new Set(["gemini-3.6-flash","gemini-3.8-flash","gemini-3.5-flash-lite"]);
const canonicalSignals=new Set(["layout","preview","save","photo"]);
const ids=new Set(["edit","preview","save","image"]);
export async function boundedJson(response,maxBytes,signal){
 const reader=response.body?.getReader();if(!reader)throw Error("invalid_response");
 const abort=()=>{void reader.cancel().catch(()=>{});};
 if(signal?.aborted){abort();reader.releaseLock();throw Error("deadline");}
 signal?.addEventListener("abort",abort,{once:true});
 const decoder=new TextDecoder("utf-8",{fatal:true});let size=0,body="";
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>maxBytes){void reader.cancel().catch(()=>{});throw Error("response_too_large");}body+=decoder.decode(value,{stream:true});}if(signal?.aborted)throw Error("deadline");body+=decoder.decode();return JSON.parse(body);}
 finally{signal?.removeEventListener("abort",abort);reader.releaseLock();}
}
export function withDeadline(task,ms){
 const controller=new AbortController();let timer;
 return Promise.race([Promise.resolve().then(()=>task(controller.signal)),new Promise((_,reject)=>{timer=setTimeout(()=>{controller.abort();reject(Error("deadline"));},ms);})]).finally(()=>clearTimeout(timer));
}
export function createGeminiAdapter({transport,key,model,timeoutMs=4500,diagnostic=(_code="")=>{}}={}){
 if(typeof transport!=="function"||typeof key!=="string"||!key.trim()||!models.has(model)||!Number.isSafeInteger(timeoutMs)||timeoutMs<1||timeoutMs>5000)throw Error("provider_configuration_invalid");
 return async function select(request){
  if(!request||!Array.isArray(request.signals)||request.signals.length!==2||new Set(request.signals).size!==2||request.signals.some(s=>!canonicalSignals.has(s))||!Array.isArray(request.candidates)||request.candidates.length!==2||new Set(request.candidates.map(c=>c?.articleId)).size!==2||request.candidates.some(c=>!c||!ids.has(c.articleId)||c.revision!==1))throw Error("invalid_intent");
  // Reconstruct input solely from known enums. Never spread caller-provided properties.
  const allowed=request.candidates.map(c=>c.articleId);
  const input=JSON.stringify({signals:request.signals,candidates:allowed});
  const payload={store:false,contents:[{role:"user",parts:[{text:"Choose one listed guide only if the intent is unambiguous; otherwise choose unknown. Return JSON only. "+input}]}],generationConfig:{temperature:0,maxOutputTokens:512,thinkingConfig:{thinkingLevel:"LOW"},responseMimeType:"application/json",responseSchema:{type:"OBJECT",properties:{articleId:{type:"STRING",enum:[...allowed,"unknown"]},revision:{type:"INTEGER"}},required:["articleId","revision"]}}};
  return withDeadline(async signal=>{
   const response=await transport(endpoint+model+":generateContent",{method:"POST",headers:{"Content-Type":"application/json","x-goog-api-key":key},body:JSON.stringify(payload),signal,redirect:"error"});
   if(!response?.ok){diagnostic("http_"+([400,401,403,404,429,500,503].includes(response?.status)?response.status:"other"));throw Error("provider_unavailable");}
   diagnostic("http_ok");
   const data=await boundedJson(response,16384,signal);
   if(data.promptFeedback?.blockReason||!Array.isArray(data.candidates)||data.candidates.length!==1||data.candidates[0].finishReason!=="STOP")return null;
   const parts=data.candidates[0].content?.parts;
   if(!Array.isArray(parts)||parts.length!==1||typeof parts[0].text!=="string"||parts[0].text.length>512)return null;
   let selection;try{selection=JSON.parse(parts[0].text);}catch{return null;}
   const verified=resolveSelection(request,selection);
   diagnostic(verified?"verified_selection":"selection_declined");
   return verified?Object.freeze({articleId:verified.articleId,revision:verified.revision}):null;
  },timeoutMs);
 };
}
