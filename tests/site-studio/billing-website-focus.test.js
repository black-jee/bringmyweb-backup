import test from "node:test";
import assert from "node:assert/strict";
import {billingSiteIdentity,selectedBillingSite,billingScopeMatches} from "../../src/site-studio/finance-v2/billing-website-focus.js";
const a={id:"a",name:"My BioStudio",slug:"beauty"},b={id:"b",name:"My BioStudio",slug:"fashion"};
test("duplicate names are distinguished by saved slug and exact project ID",()=>{
 assert.notEqual(billingSiteIdentity(a).label,billingSiteIdentity(b).label);
 assert.equal(selectedBillingSite([a,b],"b"),"b");
 assert.equal(selectedBillingSite([b,a],"a"),"a");
});
test("missing slug uses full project identity; historical records remain identifiable",()=>{
 assert.equal(billingSiteIdentity({id:"a",name:"My BioStudio"}).reference,"Website ID: a");
 assert.equal(billingSiteIdentity(undefined,"historic").reference,"Website ID: historic");
 assert.equal(selectedBillingSite([b],"a"),"b");assert.equal(selectedBillingSite([],"a"),null);
});
test("project scope retains multiple purchases and never leaks another project",()=>{
 const rows=[{id:"1",project_id:"a"},{id:"2",project_id:"a"},{id:"3",project_id:"b"},{id:"4",project_id:"historic"}];
 assert.deepEqual(rows.filter(r=>billingScopeMatches(r,"a")).map(r=>r.id),["1","2"]);
 assert.deepEqual(rows.filter(r=>billingScopeMatches(r,"b")).map(r=>r.id),["3"]);
 assert.equal(rows.filter(r=>billingScopeMatches(r,"all")).length,4);
 assert.equal(rows.filter(r=>billingScopeMatches(r,"empty")).length,0);
});
