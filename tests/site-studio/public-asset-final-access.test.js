import test from "node:test";
import assert from "node:assert/strict";
import { confirmCurrentPublicAssetAccess } from "../../supabase/functions/_shared/public-asset-final-access.mjs";
const fixture=overrides=>({expectedVersionId:"version-1",readRelease:async()=>true,readPublication:async()=>({version_id:"version-1",is_published:true}),readEntitlement:async()=>true,...overrides});
test("current public asset is served only when every check succeeds",async()=>assert.equal(await confirmCurrentPublicAssetAccess(fixture()),true));
test("revocation during download denies bytes",async()=>assert.equal(await confirmCurrentPublicAssetAccess(fixture({readEntitlement:async()=>false})),false));
test("unpublish or republish during download denies old version bytes",async()=>{
 for(const p of [null,{version_id:"version-1",is_published:false},{version_id:"version-2",is_published:true}])
  assert.equal(await confirmCurrentPublicAssetAccess(fixture({readPublication:async()=>p})),false);
});
test("disabled release and failed checks deny bytes",async()=>{
 for(const k of ["readRelease","readPublication","readEntitlement"])assert.equal(await confirmCurrentPublicAssetAccess(fixture({[k]:async()=>{throw Error("unavailable")}})),false);
 assert.equal(await confirmCurrentPublicAssetAccess(fixture({readRelease:async()=>false})),false);
 assert.equal(await confirmCurrentPublicAssetAccess(fixture({readEntitlement:async()=>null})),false);
 assert.equal(await confirmCurrentPublicAssetAccess(fixture({expectedVersionId:null})),false);
});
test("last check is canonical entitlement; no unnecessary downstream read after denial",async()=>{
 const calls=[];
 const deps=fixture({readRelease:async()=>{calls.push("release");return true},readPublication:async()=>{calls.push("publication");return {version_id:"version-1",is_published:true}},readEntitlement:async()=>{calls.push("entitlement");return true}});
 assert.equal(await confirmCurrentPublicAssetAccess(deps),true);
 assert.deepEqual(calls,["release","publication","entitlement"]);
 calls.length=0;
 assert.equal(await confirmCurrentPublicAssetAccess({...deps,readRelease:async()=>false}),false);
 assert.deepEqual(calls,[]);
});
