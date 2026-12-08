// Explicit local listener behind an approved TLS reverse proxy.
// Never invoked by Vercel build, customer frontend, or Testing001.
import {createAffiliateWebhookServer} from "./affiliate-webhook-http.mjs";
import {createPsqlExecutor,createWorkerDatabase,createPayoutWorkerDatabase,createAffiliateWorker} from "./affiliate-worker.mjs";
import {handleAffiliatePayoutEvent} from "../supabase/functions/_shared/affiliate-payout-signed-events.js";
import {razorpayKeyMatchesMode} from "../supabase/functions/_shared/razorpay-provider-core.js";
try{
 const env=process.env,kind=process.argv[2],isPayout=kind==="payout";
 if(!["payment","payout"].includes(kind)||process.argv.length!==3||env.BMW_AFFILIATE_WEBHOOK_ENABLED!=="true"||env.BMW_AFFILIATE_WORKER_ENABLED!=="true"||env.BMW_AFFILIATE_WORKER_TARGET!=="production"||env.PGHOST?.includes("vctyqqzedytovfsayqae")||env.PGUSER?.includes("vctyqqzedytovfsayqae")||!(env.PGHOST==="db.gttcbcmwibafbvkebhhh.supabase.co"||(/\.pooler\.supabase\.com$/.test(env.PGHOST||"")&&env.PGUSER?.endsWith(".gttcbcmwibafbvkebhhh"))))throw Error("webhook_target_not_authorized");
 const prefix=isPayout?"BMW_AFFILIATE_PAYOUT_":"BMW_AFFILIATE_RAZORPAY_";
 const keyId=env[prefix+"KEY_ID"],keySecret=env[prefix+"KEY_SECRET"],webhookSecret=env[prefix+"WEBHOOK_SECRET"],merchantAccountId=env[prefix+"ACCOUNT_ID"];
 if(!razorpayKeyMatchesMode("live",keyId)||!keySecret||!webhookSecret||!/^acc_[A-Za-z0-9]+$/.test(merchantAccountId||""))throw Error("provider_configuration_missing");
 const execute=createPsqlExecutor({env,role:isPayout?"bmw_affiliate_payout_worker":"bmw_affiliate_worker"});
 const db=isPayout?createPayoutWorkerDatabase({execute}):createWorkerDatabase({execute});
 const options={enabled:true,keyId,keySecret,webhookSecret,merchantAccountId};
 const handler=isPayout?(rawBody,signature)=>handleAffiliatePayoutEvent({...options,rawBody,signature,loadPayout:db.loadPayout,recordTransfer:db.recordTransfer}):createAffiliateWorker({...options,db}).event;
 const server=createAffiliateWebhookServer({enabled:true,handleEvent:handler,path:isPayout?"/affiliate-payout-events":"/affiliate-provider-events"});
 const port=Number(env.BMW_AFFILIATE_WEBHOOK_PORT||"8787");
 if(!Number.isSafeInteger(port)||port<1024||port>65535)throw Error("invalid_port");
 server.on("error",()=>{console.error("Affiliate webhook unavailable.");process.exitCode=1;});
 server.listen(port,"127.0.0.1",()=>console.log("Affiliate webhook listener ready on loopback."));
}catch{console.error("Affiliate webhook unavailable or not authorized.");process.exitCode=1;}
