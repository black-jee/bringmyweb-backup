// Node-only CLI database transport; worker logic is shared with the Edge runtime.
import {spawn} from "node:child_process";
export * from "../supabase/functions/_shared/affiliate-worker-core.js";
export function createPsqlExecutor({env=process.env,role="bmw_affiliate_worker"}={}){
 if(!["bmw_affiliate_worker","bmw_affiliate_payout_worker"].includes(role))throw Error("worker_role_not_authorized");
 if(env.BMW_AFFILIATE_WORKER_ENABLED!=="true"||env.PGSSLMODE!=="verify-full"||!env.PGHOST||!env.PGUSER||!env.PGDATABASE)throw Error("worker_connection_not_authorized");
 // No secrets in argv, no shell, no query/error output in logs.
 const pgEnv=Object.fromEntries(["PATH","HOME","PGHOST","PGPORT","PGUSER","PGDATABASE","PGPASSWORD","PGSSLMODE","PGSSLROOTCERT","PGCONNECT_TIMEOUT"].filter(k=>typeof env[k]==="string").map(k=>[k,env[k]]));
 return query=>new Promise((resolve,reject)=>{
 const child=spawn("psql",["-X","-qAt","-w","-v","ON_ERROR_STOP=1"],{env:pgEnv,stdio:["pipe","pipe","ignore"]});
 let output="",failed=false;const fail=()=>{if(!failed){failed=true;reject(Error("worker_database_unavailable"));}};
 const timer=setTimeout(()=>{child.kill("SIGKILL");fail();},20000);
 child.stdout.on("data",b=>{output+=b.toString();if(output.length>65536){child.kill("SIGKILL");fail();}});
 child.on("error",fail);child.stdin.on("error",fail);
 child.on("close",code=>{clearTimeout(timer);if(failed)return;if(code!==0){fail();return;}try{resolve(JSON.parse(output.trim()));}catch{fail();}});
 child.stdin.end("begin;\nset local statement_timeout='15s';\nset local role "+role+";\n"+query+"\ncommit;\n");
 });
}
