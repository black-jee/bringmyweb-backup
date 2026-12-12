import test from "node:test";
import assert from "node:assert/strict";
import {webcrypto} from "node:crypto";
import {supportRequestKey,clearSupportRequestKey} from "../../src/site-studio/support-request-key.js";
const account="00000000-0000-4000-8000-000000000001",other="00000000-0000-4000-8000-000000000002";
const payload={p_project_id:null,p_category:"technical_issue",p_subject:"Private subject",p_message:"Private message"};
function memory(){const data=new Map();return {getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k),data};}
test("uncertain retry reuses key after component remount, without storing support text",async()=>{
 const storage=memory(),first=await supportRequestKey(account,payload,webcrypto,storage);
 assert.deepEqual(await supportRequestKey(account,payload,webcrypto,storage),first);
 assert.doesNotMatch(JSON.stringify([...storage.data]),/Private subject|Private message/);
 clearSupportRequestKey(storage,first);
 assert.notEqual((await supportRequestKey(account,payload,webcrypto,storage)).key,first.key);
});
test("account and payload isolation",async()=>{
 const storage=memory(),a=await supportRequestKey(account,payload,webcrypto,storage);
 assert.notEqual((await supportRequestKey(other,payload,webcrypto,storage)).key,a.key);
 assert.notEqual((await supportRequestKey(account,{...payload,p_message:"Changed"},webcrypto,storage)).key,a.key);
 await assert.rejects(supportRequestKey("",payload,webcrypto,storage));
});
