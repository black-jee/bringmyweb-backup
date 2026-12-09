import test from "node:test";
import assert from "node:assert/strict";
import {validateAccessPass} from "../../src/site-studio/commercial/access-pass-client.js";
import {normalizeEntitlement,complimentaryAction,trialAction,activePaid} from "../../src/site-studio/entitlement-ui.js";
const id="00000000-0000-4000-8000-000000000001",scope={projectId:"p",draftId:"d"},pass={enabled:true,status:"invited",project_id:"p",draft_id:"d",pass_id:id,duration_hours:48,claim_by:null,starts_at:null,expires_at:null};
test("private invitation, claimed and active states are distinct",()=>{
 assert.equal(validateAccessPass(pass,scope).hours,48);
 assert.equal(validateAccessPass({...pass,status:"claimed",enabled:false},scope).status,"claimed");
 assert.equal(validateAccessPass({...pass,status:"active",enabled:false,starts_at:"2026-12-09T00:00:00Z",expires_at:"2026-12-11T00:00:00Z"},scope).status,"active");
 for(const bad of [{project_id:"other"},{draft_id:"other"},{duration_hours:0},{duration_hours:8761},{pass_id:"bad"},{enabled:false},{starts_at:"2026-12-09T00:00:00Z"},{status:"unknown"}])assert.throws(()=>validateAccessPass({...pass,...bad},scope));
});
test("complimentary entitlement never masquerades as paid or ordinary trial",()=>{
 const eligible=normalizeEntitlement({entitlement_status:"eligible",entitlement_type:"complimentary",expires_at:null},null);
 assert.equal(complimentaryAction(eligible,true),"activate");assert.equal(complimentaryAction(eligible,false),null);assert.equal(trialAction(eligible,true),null);assert.equal(activePaid(eligible),false);
 const active=normalizeEntitlement({entitlement_status:"active",entitlement_type:"complimentary",expires_at:"2099-01-01T00:00:00Z"},null);
 assert.equal(complimentaryAction(active,true),"republish");assert.equal(activePaid(active),false);assert.equal(trialAction(active,true),null);assert.equal(complimentaryAction(active,true,Date.parse("2100-01-01")),null);
});
