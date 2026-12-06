import test from "node:test";
import assert from "node:assert/strict";
import {createPrivateR2Adapter} from "../../supabase/proposals/r2-assets/worker-adapter.js";
const key="22222222-2222-4222-8222-222222222222/ast_example123";
const bytes=new Uint8Array([255,216,255,0]);
test("disabled adapter and unsafe keys never touch bucket",async()=>{
 let calls=0;const bucket={put:async()=>{calls++;},get:async()=>{calls++;}};
 await assert.rejects(createPrivateR2Adapter(bucket).putOnce(key,bytes,"image/jpeg"));
 await assert.rejects(createPrivateR2Adapter(bucket,{enabled:true}).getOnce("../secret",4));
 assert.equal(calls,0);
});
test("upload is conditional, bounded and not retried",async()=>{
 let calls=0;const adapter=createPrivateR2Adapter({put:async(k,b,o)=>{calls++;assert.equal(k,key);assert.equal(o.onlyIf.etagDoesNotMatch,"*");assert.equal(o.httpMetadata.cacheControl,"private, no-store");return {size:b.length};}},{enabled:true});
 assert.equal(await adapter.putOnce(key,bytes,"image/jpeg"),true);
 await assert.rejects(adapter.putOnce(key,new Uint8Array(3145729),"image/jpeg"));
 await assert.rejects(adapter.putOnce(key,bytes,"text/html"));
 assert.equal(calls,1);
});
test("conditional conflict is not reported as successful",async()=>{
 const adapter=createPrivateR2Adapter({put:async()=>null},{enabled:true});
 assert.equal(await adapter.putOnce(key,bytes,"image/jpeg"),false);
});
function object(chunks,size=4,mime="image/jpeg"){
 return {size,httpMetadata:{contentType:mime},body:new ReadableStream({start(c){for(const chunk of chunks)c.enqueue(chunk);c.close();}})};
}
test("valid bounded reads preserve bytes and MIME",async()=>{
 const adapter=createPrivateR2Adapter({get:async()=>object([bytes.slice(0,2),bytes.slice(2)])},{enabled:true});
 assert.deepEqual(await adapter.getOnce(key,4),{bytes,mime:"image/jpeg"});
});
test("incorrect metadata, excessive stream and truncated stream fail closed",async()=>{
 for(const value of [object([bytes],5),object([bytes],4,"text/html"),object([bytes,new Uint8Array([1])]),object([bytes.slice(0,2)])]){
  const adapter=createPrivateR2Adapter({get:async()=>value},{enabled:true});
  assert.equal(await adapter.getOnce(key,4),null);
 }
});

test("cleanup is disabled by default and rejects unsafe keys",async()=>{
 let calls=0;const bucket={delete:async()=>{calls++;},head:async()=>{calls++;}};
 await assert.rejects(createPrivateR2Adapter(bucket).deleteOnce(key));
 await assert.rejects(createPrivateR2Adapter(bucket,{enabled:true}).headOnce("../secret"));
 assert.equal(calls,0);
});
test("cleanup requires independent absence inspection and never retries",async()=>{
 const calls=[];const adapter=createPrivateR2Adapter({delete:async(k)=>{assert.equal(k,key);calls.push("delete");},head:async(k)=>{assert.equal(k,key);calls.push("head");return null;}},{enabled:true});
 await adapter.deleteOnce(key);
 assert.deepEqual(calls,["delete"]);
 assert.equal(await adapter.headOnce(key),null);
 assert.deepEqual(calls,["delete","head"]);
});
test("cleanup errors and malformed metadata fail closed",async()=>{
 let deletes=0;let heads=0;
 const adapter=createPrivateR2Adapter({delete:async()=>{deletes++;throw Error("timeout");},head:async()=>{heads++;return undefined;}},{enabled:true});
 await assert.rejects(adapter.deleteOnce(key),/timeout/);
 await assert.rejects(adapter.headOnce(key),/Invalid R2 metadata/);
 assert.equal(deletes,1);assert.equal(heads,1);
 const present=createPrivateR2Adapter({head:async()=>({size:4})},{enabled:true});
 assert.deepEqual(await present.headOnce(key),{size:4});
});
