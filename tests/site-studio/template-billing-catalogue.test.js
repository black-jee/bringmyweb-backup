import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {createTemplateCatalogue} from "../../supabase/proposals/template-billing/catalogue.mjs";
const base=new URL("../../supabase/proposals/template-billing/",import.meta.url);
const releases=await Promise.all(["bio-studio","dimw","leadflow","skillbridge"].map(async name=>JSON.parse(await readFile(new URL(name+".json",base),"utf8"))));
test("all four independent catalogues preserve approved first-launch terms",()=>{
  const catalogue=createTemplateCatalogue(releases);
  for(const release of releases) for(const [planId,amountMinor,durationDays] of [["publish_1_month",30000,30],["publish_3_months",70000,90],["publish_6_months",120000,180]]) {
    assert.deepEqual(catalogue.resolve(release.packageId,1,planId),{packageId:release.packageId,pricingRevision:1,planId,amountMinor,durationDays,currency:"INR"});
  }
});
test("hypothetical BioStudio revision leaves all prior terms and other templates unchanged",()=>{
  const next=structuredClone(releases[0]);next.revision=2;next.plans[0].amountMinor=9900;
  const catalogue=createTemplateCatalogue([...releases,next]);
  assert.equal(catalogue.resolve(next.packageId,2,"publish_1_month").amountMinor,9900);
  for(const release of releases)assert.equal(catalogue.resolve(release.packageId,1,"publish_1_month").amountMinor,30000);
  assert.throws(()=>catalogue.resolve(releases[1].packageId,2,"publish_1_month"));
  assert.throws(()=>catalogue.resolve("tpl_unknown_v1",1,"publish_1_month"));
  assert.throws(()=>catalogue.resolve(next.packageId,2,"unknown"));
  assert.throws(()=>createTemplateCatalogue([...releases,releases[0]]));
  assert.throws(()=>{catalogue.resolve(next.packageId,2,"publish_1_month").amountMinor=1;});
});
test("reject invalid amounts, duration, currency and duplicate plan identity",()=>{
  for(const edit of [r=>r.plans[0].amountMinor=1.5,r=>r.plans[0].durationDays=0,r=>r.currency="USD",r=>r.plans.push(r.plans[0])]) {
    const bad=structuredClone(releases[0]);edit(bad);assert.throws(()=>createTemplateCatalogue([bad]));
  }
});
