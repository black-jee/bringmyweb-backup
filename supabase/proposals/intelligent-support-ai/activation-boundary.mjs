// Unregistered candidate. Never deploy or bind live credentials until approved.
import {classifyQuestion,resolveSelection} from "./intent.mjs";
import {boundedJson,withDeadline} from "./gemini-adapter.mjs";
const URL_TEST="https://vctyqqzedytovfsayqae.supabase.co";
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function providerGate(c){
 return c?.deployment==="preview"&&c?.supabaseUrl===URL_TEST&&c?.enabled===true&&c?.mode==="free_provider"&&c?.eligibilityReviewed===true&&c?.privacyReviewed===true&&c?.freeProjectVerified===true&&c?.paidAuthorized===false;
}
const json=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{"Content-Type":"application/json","Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
export function createActivationHandler({authenticate,accountActive,readConfig,reserveProviderUsage,selectProvider}={}){
 return async request=>{
 if(request.method!=="POST")return json({error:"method_not_allowed"},405);
 if(!/^application\/json(?:;|$)/i.test(request.headers.get("content-type")||""))return json({error:"invalid_request"},415);
 const token=/^Bearer ([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$/.exec(request.headers.get("authorization")||"");
 if(!token||token[1].length>8192)return json({error:"authentication_required"},401);
 let actor;
 try{actor=await withDeadline(()=>authenticate(token[1]),3000);if(!actor||!uuid.test(actor.id)||await withDeadline(()=>accountActive(actor.id),3000)!==true)return json({error:"authentication_required"},401);}catch{return json({error:"authentication_required"},401);}
 let body;try{body=await withDeadline(s=>boundedJson(request,8192,s),3000);}catch{return json({error:"invalid_request"},400);}
 if(!body||typeof body!=="object"||Array.isArray(body)||Object.keys(body).sort().join(",")!=="locale,question"||typeof body.question!=="string"||body.question.length>1000||!body.question.trim()||!["en","hi","hinglish"].includes(body.locale))return json({error:"invalid_request"},400);
 const result=classifyQuestion(body.question,body.locale);
 const fallback=()=>json({answer:result.answer,route:result.answer.kind==="verified_guidance"?"local":"human"});
 if(!result.request)return fallback();
 try{
 if(!providerGate(await withDeadline(()=>readConfig(),2000)))return fallback();
 if(await withDeadline(()=>reserveProviderUsage(actor.id),3000)!==true)return fallback();
 if(!providerGate(await withDeadline(()=>readConfig(),2000)))return fallback();
 const selected=await withDeadline(()=>selectProvider(result.request),5000);
 const answer=resolveSelection(result.request,selected);
 return answer?json({answer,route:"provider"}):fallback();
 }catch{return fallback();}
 };
}
