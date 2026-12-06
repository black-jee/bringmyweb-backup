import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {validatePackageManifest,validateSiteDocument} from "../../src/site-studio/schema/validate-site-document.js";
import {whatsappLink} from "../../src/site-studio/packages/bio-studio/whatsapp.js";
const base=new URL("../../src/site-studio/packages/bio-studio/",import.meta.url);
const schema=JSON.parse(await readFile(new URL("schema.json",base),"utf8"));
const doc=JSON.parse(await readFile(new URL("default-data.json",base),"utf8"));
test("BioStudio manifest and starter document satisfy shared publishing contract",()=>{
 assert.deepEqual(validatePackageManifest(schema),[]);
 assert.deepEqual(validateSiteDocument(doc,schema,{publish:true}),[]);
});
test("product catalogue offers image editing and bounded collections",()=>{
 const products=schema.sections.find(s=>s.type==="products");
 assert.equal(products.propsSchema.properties.items.maxItems,30);
 const collection=products.editor.find(f=>f.control==="collection").collection;
 assert.equal(collection.maxItems,30);
 assert.ok(collection.itemFields.some(f=>f.path==="assetId"&&f.control==="image-asset"));
});
test("Indian numbers normalize and product name and price are encoded",()=>{
 const url=new URL(whatsappLink("98765 43210",{title:"Tea & cake",price:"₹299"}));
 assert.equal(url.origin,"https://wa.me");
 assert.equal(url.pathname,"/919876543210");
 assert.match(url.searchParams.get("text"),/Tea & cake.*₹299/);
 assert.equal(new URL(whatsappLink("+44 7700 900123")).pathname,"/447700900123");
});
test("invalid numbers cannot create external URLs",()=>{
 for(const value of ["","abc","javascript:alert(1)","https://evil.example","123"])assert.equal(whatsappLink(value),"");
});
