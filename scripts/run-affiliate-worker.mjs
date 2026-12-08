// Explicit one-shot CLI, never runs during build or in the browser.
import {createWorkerDatabase,createPsqlExecutor,createAffiliateWorker,runAffiliatePaymentBatch,runAffiliateAccrualBatch} from "./affiliate-worker.mjs";
import {razorpayKeyMatchesMode} from "../supabase/functions/_shared/razorpay-provider-core.js";
try{
 const env=process.env;
 if(env.BMW_AFFILIATE_WORKER_ENABLED!=="true"||env.BMW_AFFILIATE_WORKER_TARGET!=="production"||env.PGHOST?.includes("vctyqqzedytovfsayqae")||env.PGUSER?.includes("vctyqqzedytovfsayqae")||!(env.PGHOST==="db.gttcbcmwibafbvkebhhh.supabase.co"||(/\.pooler\.supabase\.com$/.test(env.PGHOST||"")&&env.PGUSER?.endsWith(".gttcbcmwibafbvkebhhh")))||!razorpayKeyMatchesMode("live",env.BMW_AFFILIATE_RAZORPAY_KEY_ID)||!env.BMW_AFFILIATE_RAZORPAY_KEY_SECRET)throw Error("worker_release_not_authorized");
 const db=createWorkerDatabase({execute:createPsqlExecutor({env})});
 const worker=createAffiliateWorker({db,enabled:true,providerCoverageAccepted:env.BMW_AFFILIATE_PROVIDER_COVERAGE_ACCEPTED==="true",keyId:env.BMW_AFFILIATE_RAZORPAY_KEY_ID,keySecret:env.BMW_AFFILIATE_RAZORPAY_KEY_SECRET});
 const [mode,cursor,extra]=process.argv.slice(2);
 if(extra!==undefined)throw Error("invalid_arguments");
 if(mode==="payment"&&cursor){const r=await worker.reconcile(cursor);console.log(JSON.stringify({clear:r.clear,reason:r.reason,recorded:r.recorded??0}));}
 else if(mode==="accrue"){const after=cursor===undefined?null:JSON.parse(cursor);const r=await runAffiliateAccrualBatch({db,after,limit:5});console.log(JSON.stringify(r));}
 else if(mode==="batch"){const r=await runAffiliatePaymentBatch({db,worker,after:cursor??null,limit:5});console.log(JSON.stringify({processed:r.results.length,cleared:r.results.filter(x=>x.clear).length,adjustments:r.results.reduce((a,x)=>a+x.recorded,0),nextCursor:r.nextCursor,complete:r.complete}));}
 else throw Error("invalid_arguments");
}catch{console.error("Affiliate worker unavailable or not authorized.");process.exitCode=1;}
