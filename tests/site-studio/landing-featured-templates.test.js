import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {FEATURED_TEMPLATE_ORDER,FEATURED_TEMPLATE_CATALOGUE,selectFeaturedTemplates,readFeaturedReleaseRows,FEATURED_TEMPLATE_LIMIT} from "../../src/site-studio/commercial/landing-featured-templates.js";
const release=c=>({package_id:c.packageId,package_version:c.packageVersion,schema_version:c.schemaVersion,is_active:true});
test("reviewed marketing metadata matches active registry and exact installed manifests",()=>{
 const registry=readFileSync(new URL("../../src/site-studio/packages/registry.js",import.meta.url),"utf8");
 assert.equal(new Set(FEATURED_TEMPLATE_CATALOGUE.map(x=>x.packageId)).size,FEATURED_TEMPLATE_CATALOGUE.length);
 for(const c of FEATURED_TEMPLATE_CATALOGUE){
  const m=JSON.parse(readFileSync(new URL("../../src/site-studio/packages/"+c.manifestPath,import.meta.url),"utf8"));
  assert.deepEqual([c.packageId,c.packageVersion,c.schemaVersion],[m.packageId,m.packageVersion,m.documentSchemaVersion]);
  assert.ok(registry.includes('import '+c.registryKey+' from "./'+c.manifestPath+'"'));
  const start=registry.indexOf("manifest: "+c.registryKey+",");assert.ok(start>=0);
  const metadata=registry.slice(start).split("preview:")[0];
  assert.match(metadata,/status: "active"/);assert.doesNotMatch(metadata,/status: "retired"/);
 }
 assert.ok(FEATURED_TEMPLATE_ORDER.every(id=>FEATURED_TEMPLATE_CATALOGUE.some(c=>c.packageId===id)));
});
test("selection preserves ordering, caps at four, deduplicates and rejects unknown or inactive identities",()=>{
 const extra=Array.from({length:6},(_,i)=>({packageId:"future_"+i,packageVersion:"2",schemaVersion:2,name:"Future "+i,category:"Test",description:"Test description",connection:"Test contact"}));
 const rows=extra.map(release);
 const order=["unknown",extra[3].packageId,extra[3].packageId,extra[1].packageId,extra[4].packageId,extra[0].packageId,extra[2].packageId];
 assert.equal(FEATURED_TEMPLATE_LIMIT,4);
 assert.deepEqual(selectFeaturedTemplates(order,extra,rows).map(x=>x.packageId),["future_3","future_1","future_4","future_0"]);
 const current=FEATURED_TEMPLATE_CATALOGUE[0],unapproved={...release(current),package_id:"tpl_leadflow_digital_agency_v1"};
 assert.deepEqual(selectFeaturedTemplates([unapproved.package_id,current.packageId],FEATURED_TEMPLATE_CATALOGUE,[unapproved,{...release(current),is_active:false},{...release(current),schema_version:999}]),[]);
 assert.deepEqual(selectFeaturedTemplates([],extra,rows),[]);assert.deepEqual(selectFeaturedTemplates(null,extra,rows),[]);assert.deepEqual(selectFeaturedTemplates(order,extra,null),[]);
});
test("existing release reader uses narrow read-only scope and fails closed on errors or cancellation",async()=>{
 const calls=[],rows=FEATURED_TEMPLATE_CATALOGUE.map(release);
 function mock(response){const q={select(v){calls.push(["select",v]);return q},in(k,v){calls.push(["in",k,v]);return q},eq(k,v){calls.push(["eq",k,v]);return q},limit(v){calls.push(["limit",v]);return q},abortSignal(s){calls.push(["signal",s]);return q},then(ok,fail){return Promise.resolve(response).then(ok,fail)}};return {from(t){calls.push(["from",t]);return q}}}
 const c=new AbortController();
 assert.deepEqual(await readFeaturedReleaseRows(mock({data:rows,error:null}),c.signal),rows);
 assert.deepEqual(calls.slice(0,5),[["from","site_package_releases"],["select","package_id,package_version,schema_version,is_active"],["in","package_id",Array.from(FEATURED_TEMPLATE_ORDER)],["eq","is_active",true],["limit",100]]);
 assert.equal(calls[5][0],"signal");
 assert.deepEqual(await readFeaturedReleaseRows(mock({data:rows,error:{message:"denied"}}),c.signal),[]);
 assert.deepEqual(await readFeaturedReleaseRows({from(){throw Error("unavailable")}},c.signal),[]);
 c.abort();assert.deepEqual(await readFeaturedReleaseRows(mock({data:rows}),c.signal),[]);
});
