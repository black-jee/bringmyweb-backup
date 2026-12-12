import test from "node:test";
import assert from "node:assert/strict";
import {mySitesCardPresentation as view,mySitesPaymentAttention as attention} from "../../src/site-studio/refresh/my-sites-card-presentation.js";
const now=Date.parse("2026-12-12T00:00:00Z"),draft={id:"a",status:"draft",slug:"a"},live={...draft,status:"published",legalPublicationStatus:"live"},held={...live,legalPublicationStatus:"held"},unknown={...live,legalPublicationStatus:"unknown"},privateSite={...live,legalPublicationStatus:"private"};
const expired={status:"expired",type:"paid",expiresAt:"2026-12-11T00:00:00Z",error:false};
test("verified public access, policy hold and unknown states have distinct safe actions",()=>{
 assert.equal(view(live,null,null,now).action,"open");
 assert.equal(view(held,null,null,now).label,"Review & republish");
 assert.equal(view(unknown,null,null,now).action,"refresh");
 assert.equal(view(privateSite,null,null,now).label,"Check publishing access");
 assert.equal(view(draft,null,null,now).label,"Preview & publish");
 assert.match(view({...live,legalPublicationStatus:undefined},null,null,now).detail,/marked as published/);
});
test("renewal is shown only for verified elapsed entitlement without confirmed public access",()=>{
 assert.equal(view(privateSite,expired,null,now).label,"Review renewal");
 assert.equal(view(live,expired,null,now).action,"open");
 assert.equal(view(unknown,expired,null,now).action,"refresh");
 for(const e of [null,{...expired,error:true},{...expired,expiresAt:"invalid"},{...expired,expiresAt:"2027-01-01"},{...expired,status:"active"}]) assert.notEqual(view(draft,e,null,now).label,"Review renewal");
});
test("payment attention is project bound, positive only and overrides renewal without asserting capture",()=>{
 const p=attention([{project_id:"b",status:"captured_pending"},{project_id:"a",status:"fulfilled"},{project_id:"a",status:"reserved"},{project_id:"a",status:"payment_pending"},{project_id:"c",status:"captured_pending"}],["a","b"]);
 assert.deepEqual(Object.keys(p).sort(),["a","b"]);
 assert.equal(view(draft,expired,p.a,now).label,"Check payment status");
 assert.match(view(draft,expired,p.a,now).attention,/Do not pay again/);
 assert.equal(view(live,null,p.b,now).label,"Review payment status");
 assert.equal(view(live,null,{status:"late_payment_review"},now).action,"billing");
 assert.equal(view(live,null,{status:"late_payment_review"},now).label,"Review payment history");
 assert.equal(view(draft,null,{status:"reserved"},now).label,"Review existing checkout");
 assert.deepEqual(attention([{project_id:"a",status:"fulfilled"},{project_id:"a",status:"cancelled"}],["a"]),{});
 assert.match(view(draft,null,null,now).attention,/Already paid/);
});
