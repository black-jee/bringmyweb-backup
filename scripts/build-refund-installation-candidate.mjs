import {readFileSync} from "node:fs";
import {fileURLToPath} from "node:url";
const root=new URL("../",import.meta.url);
const path=(n,followup=false)=>new URL("supabase/proposals/finance-v2-refund-"+n+(followup?"-followup.sql":"-draft.sql"),root);
export function buildRefundCandidate({stage="complete",rollback=true}={}){
 const manifest=JSON.parse(readFileSync(new URL("supabase/proposals/finance-v2-refund-installation-manifest.json",root),"utf8"));
 if(manifest.target!=="vctyqqzedytovfsayqae"||manifest.mode!=="test"||manifest.releaseEnabled!==false||!["foundation","complete"].includes(stage))throw Error("invalid candidate scope");
 const modules=stage==="complete"?[...manifest.foundation,...manifest.cutover,...manifest.followups]:manifest.foundation;
 if(!Array.isArray(manifest.followups)||manifest.followups.join(",")!=="net-cost-lock,affiliate-history,payment-history,entitlement-status,unsettled-capture,withdrawal-capability,review-resolution")throw Error("invalid installed followup inventory");
 if(modules.length!==(stage==="complete"?26:16)||new Set(modules).size!==modules.length||modules.some(n=>!/^[a-z-]+$/.test(n)))throw Error("invalid module inventory");
 const bodies=modules.map(n=>{
  const raw=readFileSync(path(n,manifest.followups.includes(n)),"utf8");
  // Each reviewed source has one explicit outer transaction. Remove only
  // those exact boundaries, never rewrite internal SQL or function bodies.
  if((raw.match(/^begin;\s*$/gim)||[]).length!==1||(raw.match(/^commit;\s*$/gim)||[]).length!==1||!/^commit;\s*$/im.test(raw.slice(raw.lastIndexOf("\ncommit;")+1)))throw Error("unexpected transaction envelope: "+n);
  return "-- MODULE: "+n+"\n"+raw.replace(/^begin;\s*$/im,"").replace(/\ncommit;\s*$/i,"");
 });
 return "-- Testing001 only. Generated from reviewed drafts; not a release authorization.\nBEGIN;\n"+bodies.join("\n\n")+"\nDO $verify$ BEGIN\n IF NOT EXISTS(SELECT 1 FROM private.finance_v2_refund_release WHERE singleton AND NOT enabled AND NOT withdrawal_cutover_ready AND NOT publishing_cutover_ready AND NOT provider_acceptance_ready AND NOT retention_ready AND NOT policy_ready) THEN RAISE EXCEPTION 'refund_release_must_remain_closed'; END IF;\nEND $verify$;\n"+(rollback?"ROLLBACK;":"COMMIT;")+"\n";
}
if(process.argv[1]&&fileURLToPath(import.meta.url)===process.argv[1]){
 // CLI emits rollback-only SQL, never connects to any database.
 process.stdout.write(buildRefundCandidate({stage:process.argv.includes("--foundation")?"foundation":"complete"}));
}
