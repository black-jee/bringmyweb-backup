import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { buildSamplePreview, sampleImageFallback, recoverSampleImage } from "../../src/site-studio/packages/sample-preview.js";
const ids=["tpl_biostudio_v1","tpl_skillbridge_education_v1"];
for(const id of ids) {
  test(id+" sample assets are display-only, preserve real content and are reversible",()=>{
    const doc={sections:[{type:"hero",props:{headline:"My real title",heroImageAssetId:""}},{type:"services",props:{items:[{id:"a",assetId:"real",title:"Actual course"},{id:"b",assetId:""}]}},{type:"about",enabled:false,props:{imageAssetId:""}}]};
    const snapshot=JSON.stringify(doc);
    const urls={real:"/real.jpg"};
    const on=buildSamplePreview(id,doc,urls,true);
    assert.notEqual(on.document,doc);
    assert.equal(on.document.sections[0].props.headline,"My real title");
    assert.equal(on.document.sections[1].props.items[0].assetId,"real");
    assert.equal(on.document.sections[1].props.items[0].title,"Actual course");
    assert.equal(on.document.sections[2].props.imageAssetId,"");
    assert.equal(on.assetUrls.real,"/real.jpg");
    assert.equal(JSON.stringify(doc),snapshot);
    assert.deepEqual(urls,{real:"/real.jpg"});
    for(const [key,url] of Object.entries(on.assetUrls)) if(key.startsWith("__bmw_sample_")) assert.ok(existsSync("public"+(sampleImageFallback(key)||url)));
    assert.strictEqual(buildSamplePreview(id,doc,urls,false).document,doc);
  });
}
test("retired templates remain registered but only BioStudio and SkillBridge are active",()=>{
  const registry=readFileSync("src/site-studio/packages/registry.js","utf8");
  assert.equal((registry.match(/status: "active"/g)||[]).length,2);
  for(const name of ["DIMW Universal Business","LeadFlow — Digital Agency Edition"]) assert.match(registry.slice(registry.indexOf('name: "'+name+'"'),registry.indexOf('name: "'+name+'"')+850),/status: "retired"/);
  for(const name of ["BioStudio — Instagram Storefront","SkillBridge — Education & Coaching"]) assert.match(registry.slice(registry.indexOf('name: "'+name+'"'),registry.indexOf('name: "'+name+'"')+850),/status: "active"/);
});

test("sample photos use fixed HTTPS sources, preserve fallback assets, and never replace real images",()=>{
  const manifest=JSON.parse(readFileSync("public/sample-content/photo-sources.json","utf8"));
  for(const [key,photo] of Object.entries(manifest.photos)){
    assert.equal(sampleImageFallback("__bmw_sample_"+key),"/sample-content/"+photo.fallback+".svg");
    assert.ok(existsSync("public"+sampleImageFallback("__bmw_sample_"+key)));
    assert.equal(new URL(photo.download).hostname,"images.pexels.com");
  }
  const doc={sections:[{type:"header",props:{logoAssetId:""}},{type:"hero",props:{heroImageAssetId:""}},{type:"products",props:{items:[{assetId:""},{assetId:""}]}},{type:"services",props:{items:[{assetId:""}]}},{type:"portfolio",props:{items:[{assetId:""}]}}]};
  const seen=new Set();
  for(const packageId of ids){
    const display=buildSamplePreview(packageId,doc,{},true);
    for(const [key,url] of Object.entries(display.assetUrls)){
      const slot=key.replace("__bmw_sample_","");
      if(Object.hasOwn(manifest.photos,slot)){
        assert.equal(url,manifest.photos[slot].download);
        assert.equal(new URL(url).origin,"https://images.pexels.com");
        seen.add(slot);
      } else assert.ok(url.startsWith("/sample-content/"));
    }
    assert.deepEqual(buildSamplePreview(packageId,doc,{},false).assetUrls,{});
  }
  assert.deepEqual([...seen].sort(),Object.keys(manifest.photos).sort());
  const target={src:manifest.photos.study.download,getAttribute(){return this.src}};
  recoverSampleImage({currentTarget:target},"__bmw_sample_study");
  assert.equal(target.src,"/sample-content/study.svg");
  recoverSampleImage({currentTarget:target},"real-user-image");
  assert.equal(target.src,"/sample-content/study.svg");
});
