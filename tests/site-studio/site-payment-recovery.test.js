import test from "node:test";
import assert from "node:assert/strict";
import {checkSiteLegacyPayments} from "../../src/site-studio/finance-v2/site-payment-recovery.mjs";
const id=n=>"00000000-0000-4000-8000-"+String(n).padStart(12,"0");
const scope={projectId:id(1),draftId:id(2)};
const target=n=>({order_id:id(n),project_id:scope.projectId});
function fixture(targets,results=[],project=scope.projectId){
 const calls=[];
 const client={rpc:async(name,args)=>{assert.equal(name,"finance_v2_site_recovery_targets");assert.deepEqual(args,{p_draft:scope.draftId});return {data:{project_id:project,targets}};},functions:{invoke:async(name,{body})=>{assert.equal(name,"reconcile-site-test-payment-order");calls.push(body.orderId);const r=results.shift();if(r instanceof Error)throw r;return r;}}};
 return {client,calls};
}
const reply=(payment,extra={})=>({data:{ok:true,reconciled:true,payment,...extra}});
test("No order, no recovery operation",async()=>{const f=fixture([]);assert.deepEqual(await checkSiteLegacyPayments(f.client,scope),{kind:"no_targets",checked:0});assert.deepEqual(f.calls,[]);});
test("Reject all targets before invoking if a target belongs to another website",async()=>{const f=fixture([target(3),{order_id:id(4),project_id:id(9)}]);await assert.rejects(checkSiteLegacyPayments(f.client,scope),/recovery_target_invalid/);assert.deepEqual(f.calls,[]);});
test("Reject mismatched project, malformed or duplicate order and excess targets",async()=>{for(const [targets,project] of [[[target(3)],id(9)],[[target(3),target(3)],scope.projectId],[[{order_id:"bad",project_id:scope.projectId}],scope.projectId],[Array.from({length:6},(_,i)=>target(i+3)),scope.projectId]]){const f=fixture(targets,[],project);await assert.rejects(checkSiteLegacyPayments(f.client,scope));assert.deepEqual(f.calls,[]);}});
test("Unpaid observations do not imply cancelled orders",async()=>{const f=fixture([target(3),target(4)],[reply("not_paid"),reply("not_paid")]);assert.deepEqual(await checkSiteLegacyPayments(f.client,scope),{kind:"checked",checked:2,verified:0,unpaid:2,pending:0});assert.deepEqual(f.calls,[id(3),id(4)]);});
test("Stop after verified capture or pending payment",async()=>{for(const [r,verified,pending] of [[reply("verified",{published:true}),1,0],[reply("captured_publication_pending",{evidenceRecorded:true}),0,1],[reply("awaiting_verified_webhook"),0,1]]){const f=fixture([target(3),target(4)],[r]);assert.deepEqual(await checkSiteLegacyPayments(f.client,scope),{kind:"checked",checked:1,verified,unpaid:0,pending});assert.deepEqual(f.calls,[id(3)]);}});
test("Provider failures stop recovery and do not erase earlier observations",async()=>{for(const error of [new Error("network"),{error:{message:"unavailable"}},reply("manual_review"),reply("verified",{published:false}),reply("captured_publication_pending")]){const f=fixture([target(3),target(4),target(5)],[reply("not_paid"),error]);assert.deepEqual(await checkSiteLegacyPayments(f.client,scope),{kind:"unconfirmed",checked:1,verified:0,unpaid:1,pending:0});assert.deepEqual(f.calls,[id(3),id(4)]);}});
