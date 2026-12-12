import test from "node:test";
import assert from "node:assert/strict";
import {readOwnerSupportAccess,supportAccessQueues} from "../../src/site-studio/owner-support-access.js";
const owner="fixture-owner",session={user:{id:owner},access_token:"synthetic-token"};
function client(level="aal2",first=session,last=first){let n=0;return {auth:{getSession:async()=>({data:{session:n++===0?first:last}}),mfa:{getAuthenticatorAssuranceLevel:async()=>({data:{currentLevel:level}})}}};}
test("support access requires explicit assurance for the same session",async()=>{
 assert.equal(await readOwnerSupportAccess(client(),owner),"verified");
 assert.equal(await readOwnerSupportAccess(client("aal1"),owner),"required");
 assert.equal(await readOwnerSupportAccess(client(null),owner),"unavailable");
 assert.equal(await readOwnerSupportAccess(client("aal2",null),owner),"unavailable");
 assert.equal(await readOwnerSupportAccess(client("aal2",{...session,user:{id:"other"}}),owner),"unavailable");
 assert.equal(await readOwnerSupportAccess(client("aal2",session,{...session,access_token:"different"}),owner),"unavailable");
 assert.equal(await readOwnerSupportAccess(client("aal2",session,null),owner),"unavailable");
});
test("support access fails closed on SDK rejection and timeout",async()=>{
 assert.equal(await readOwnerSupportAccess({auth:{getSession:async()=>{throw Error("offline")}}},owner),"unavailable");
 assert.equal(await readOwnerSupportAccess({auth:{getSession:()=>new Promise(()=>{})}},owner,{timeoutMs:5}),"unavailable");
});
test("unverified private support does not poll its queue while other queues remain",()=>{
 const queues=["support","reviews","reports"];
 for(const state of ["checking","required","unavailable"])assert.deepEqual(supportAccessQueues(queues,state),["reviews","reports"]);
 assert.deepEqual(supportAccessQueues(queues,"verified"),queues);
});
