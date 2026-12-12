// Unregistered server handler proposal. No Deno.serve, environment secrets or live client setup.
import {classifyQuestion} from "./intent.mjs";
import {boundedJson,withDeadline} from "./gemini-adapter.mjs";
import {safeLocale,retrieveAnswer} from "../../../src/site-studio/intelligent-support/knowledge-engine.js";
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const testingUrl="https://vctyqqzedytovfsayqae.supabase.co";
const json=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
export function createAuthVerifier(authClient){
 return async token=>{const r=await authClient.auth.getUser(token);const user=r?.data?.user;return !r?.error&&user&&uuid.test(user.id)&&user.is_anonymous===false?{id:user.id}:null;};
}
export function createUsageReserver(serviceClient){
 return async accountId=>{const r=await serviceClient.rpc("reserve_support_ai_mock_usage",{p_actor:accountId});return !r?.error&&r.data===true;};
}
export function mockGate(config){
 return config?.deployment==="preview"&&config?.supabaseUrl===testingUrl&&config?.mode==="synthetic_mock"&&config?.enabled===true&&config?.eligibilityReviewed===true&&config?.privacyReviewed===true&&config?.paidAuthorized===false;
}
export function createSupportHandler({authenticate,accountActive,reserveUsage,readConfig,selectMock}={}){
 return async request=>{
  if(request.method!=="POST")return json({error:"method_not_allowed"},405);
  if(!/^application\/json(?:;|$)/i.test(request.headers.get("content-type")||""))return json({error:"invalid_request"},415);
  const auth=/^Bearer ([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$/.exec(request.headers.get("authorization")||"");
  if(!auth||auth[1].length>8192)return json({error:"authentication_required"},401);
  let actor;
  try{actor=await withDeadline(()=>authenticate(auth[1]),3000);if(!actor||!uuid.test(actor.id)||await withDeadline(()=>accountActive(actor.id),3000)!==true)return json({error:"authentication_required"},401);}catch{return json({error:"authentication_required"},401);}
  let body;try{body=await withDeadline(()=>boundedJson(request,8192),3000);}catch{return json({error:"invalid_request"},400);}
  if(!body||typeof body!=="object"||Array.isArray(body)||Object.keys(body).sort().join(",")!=="locale,question"||typeof body.question!=="string"||body.question.length>1000||!body.question.trim()||!["en","hi","hinglish"].includes(body.locale))return json({error:"invalid_request"},400);
  const result=classifyQuestion(body.question,body.locale);
  const fallback=()=>json({answer:result.answer,route:result.answer.kind==="verified_guidance"?"local":"human"});
  if(!result.request)return fallback();
  // Mock-only gate. No real transport can be constructed by this handler.
  try{
   if(!mockGate(await withDeadline(()=>readConfig(),2000)))return fallback();
   if(await withDeadline(()=>reserveUsage(actor.id),3000)!==true)return fallback();
   if(!mockGate(await withDeadline(()=>readConfig(),2000)))return fallback();
   // The mock returns only a selection, never an answer or account information.
   const selection=await withDeadline(()=>selectMock(result.request),3000);
   const {resolveSelection}=await import("./intent.mjs");
   const answer=resolveSelection(result.request,selection);
   if(!answer)return fallback();
   return json({answer,route:"synthetic_mock"});
  }catch{return fallback();}
 };
}
