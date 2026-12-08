import test from "node:test";
import assert from "node:assert/strict";
import {beginOwnerAuthenticator,verifyOwnerAuthenticator} from "../../src/site-studio/affiliate/owner-authenticator.js";
function fixture({id="owner",verified=false,level="aal2",fail=false}={}){
 const calls=[];
 const auth={getUser:async()=>({data:{user:{id}}}),mfa:{
 listFactors:async()=>({data:{totp:verified?[{id:"existing",status:"verified"}]:[]}}),
 enroll:async(params)=>{calls.push(["enroll",params]);return {data:{id:"new",totp:{secret:"fixture-only",qr_code:"data:image/svg+xml;utf8,fixture"}}};},
 challengeAndVerify:async(params)=>{calls.push(["verify",params]);return {error:fail?true:null};},
 getAuthenticatorAssuranceLevel:async()=>({data:{currentLevel:level}})
 }};
 return {auth,calls};
}
test("owner setup requires matching server-verified identity",async()=>{const {auth,calls}=fixture({id:"other"});await assert.rejects(beginOwnerAuthenticator(auth,"owner"),/owner_session_changed/);await assert.rejects(verifyOwnerAuthenticator(auth,"owner","existing","123456"),/owner_session_changed/);assert.deepEqual(calls,[]);});
test("existing verified factor is reused without enrolling or deleting",async()=>{const {auth,calls}=fixture({verified:true});assert.deepEqual(await beginOwnerAuthenticator(auth,"owner"),{factorId:"existing",qrCode:null,secret:null});assert.deepEqual(calls,[]);});
test("new factor requires explicit verification and only AAL2 succeeds",async()=>{const {auth,calls}=fixture();const factor=await beginOwnerAuthenticator(auth,"owner");assert.equal(factor.factorId,"new");assert.equal(calls.length,1);await assert.rejects(verifyOwnerAuthenticator(auth,"owner",factor.factorId,"123"),/invalid_code/);assert.equal(await verifyOwnerAuthenticator(auth,"owner",factor.factorId,"123456"),true);assert.equal(calls.length,2);});
test("verification and assurance failures fail closed",async()=>{for(const options of [{fail:true},{level:"aal1"}]){const {auth}=fixture(options);await assert.rejects(verifyOwnerAuthenticator(auth,"owner","existing","123456"));}});
