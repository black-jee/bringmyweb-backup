// Production-only candidate. Not deployed, not scheduled, no money transfer.
import postgres from "npm:postgres@3.4.7";
import {createWorkerDatabase,createAffiliateWorker} from "../_shared/affiliate-worker-core.js";
import {runScheduledAffiliateTick} from "../_shared/affiliate-scheduled-tick.js";
import {razorpayKeyMatchesMode} from "../_shared/razorpay-provider-core.js";
const project="gttcbcmwibafbvkebhhh";
const hex=/^[a-f0-9]{64}$/;
function respond(status:number,body:Record<string,unknown>){return Response.json(body,{status,headers:{"Cache-Control":"no-store"}});}
function matches(a:string,b:string){if(!hex.test(a)||!hex.test(b))return false;let diff=0;for(let i=0;i<64;i++)diff|=a.charCodeAt(i)^b.charCodeAt(i);return diff===0;}
Deno.serve(async req=>{
 if(req.method!=="POST")return respond(405,{status:"method_not_allowed"});
 const env=Deno.env;
 const secret=env.get("BMW_AFFILIATE_SCHEDULER_SECRET")||"";
 if(!matches(req.headers.get("x-affiliate-scheduler-secret")||"",secret))return respond(401,{status:"unauthorized"});
 if(env.get("SUPABASE_URL")!=="https://"+project+".supabase.co"||env.get("BMW_AFFILIATE_WORKER_ENABLED")!=="true")return respond(503,{status:"disabled"});
 const keyId=env.get("BMW_AFFILIATE_RAZORPAY_KEY_ID")||"",keySecret=env.get("BMW_AFFILIATE_RAZORPAY_KEY_SECRET")||"";
 const raw=env.get("BMW_AFFILIATE_WORKER_DATABASE_URL")||"",ca=env.get("BMW_AFFILIATE_WORKER_DB_CA")||"";
 let url:URL;
 try{url=new URL(raw);}catch{return respond(503,{status:"disabled"});}
 const direct=url.hostname==="db."+project+".supabase.co"&&url.username==="bmw_affiliate_runner";
 const pooled=url.hostname.endsWith(".pooler.supabase.com")&&url.username==="bmw_affiliate_runner."+project;
 if(!razorpayKeyMatchesMode("live",keyId)||!keySecret||!ca.includes("BEGIN CERTIFICATE")||!["postgres:","postgresql:"].includes(url.protocol)||!(direct||pooled)||!url.password||url.pathname!=="/postgres"||url.search||url.hash)return respond(503,{status:"disabled"});
 const sql=postgres(raw,{max:1,prepare:false,connect_timeout:5,idle_timeout:5,ssl:{ca,rejectUnauthorized:true}});
 try{
  const execute=async(query:string)=>await sql.begin(async tx=>{
   await tx.unsafe("set local role bmw_affiliate_worker");
   await tx.unsafe("set local statement_timeout='8s'");
   const rows=await tx.unsafe(query);
   if(rows.length!==1)throw Error("invalid_result");
   return Object.values(rows[0])[0];
  });
  const db=createWorkerDatabase({execute});
  const deadline=Date.now()+75000;
  const fetchImpl:typeof fetch=(input,init)=>{const remaining=deadline-Date.now();if(remaining<=0)throw Error("tick_budget");return fetch(input,{...init,signal:AbortSignal.any([AbortSignal.timeout(remaining),...(init?.signal?[init.signal]:[])])});};
  const worker=createAffiliateWorker({db,keyId,keySecret,enabled:true,providerCoverageAccepted:env.get("BMW_AFFILIATE_PROVIDER_COVERAGE_ACCEPTED")==="true",fetchImpl});
  const claim=()=>execute("select private.bmw_affiliate_worker_claim_tick()");
  const finish=async(lease:string,accrual:{paidAt:string,orderId:string}|null,payment:string|null,ok:boolean)=>await sql.begin(async tx=>{
   await tx.unsafe("set local role bmw_affiliate_worker");
   await tx.unsafe("set local statement_timeout='8s'");
   const [row]=await tx`select private.bmw_affiliate_worker_finish_tick(${lease}::uuid,${accrual?.paidAt??null}::timestamptz,${accrual?.orderId??null}::uuid,${payment}::text,${ok}::boolean) as ok`;
   return row?.ok===true;
  });
  const result=await runScheduledAffiliateTick({db,worker,claim,finish});
  return respond(result.status==="retry_required"?503:200,result);
 }catch{return respond(503,{status:"retry_required"});}
 finally{try{await sql.end({timeout:1});}catch{}}
});
