import test from "node:test";
import assert from "node:assert/strict";
import {changeBioProducts,newBioProduct,updateBioSection} from "../../src/site-studio/packages/bio-studio/business-document.js";
test("catalogue changes preserve layout and other sections without mutating saved data",()=>{const contact={type:"contact_info",props:{whatsapp:""}};const doc={sections:[{type:"products",enabled:false,props:{title:"Shop",items:[]}},contact]};const next=changeBioProducts(doc,rows=>[...rows,newBioProduct("p1")]);assert.equal(doc.sections[0].props.items.length,0);assert.equal(next.sections[0].enabled,false);assert.equal(next.sections[1],contact);assert.equal(next.sections[0].props.items[0].id,"p1");assert.throws(()=>changeBioProducts(doc,()=>Array.from({length:31},(_,i)=>newBioProduct(String(i)))));assert.throws(()=>changeBioProducts(doc,()=>[newBioProduct("x"),newBioProduct("x")]));assert.throws(()=>updateBioSection({sections:[]},"contact_info",p=>p));});

import {readFile} from "node:fs/promises";
import {validateSiteDocument} from "../../src/site-studio/schema/validate-site-document.js";
const base=new URL("../../src/site-studio/packages/bio-studio/",import.meta.url);
test("real BioStudio catalogue edits retain valid document and original sections",async()=>{
 const schema=JSON.parse(await readFile(new URL("schema.json",base),"utf8"));
 const document=JSON.parse(await readFile(new URL("default-data.json",base),"utf8"));
 const changed=changeBioProducts(document,rows=>[...rows,{...newBioProduct("product_test"),title:"Tea",price:"₹299"}]);
 const result=updateBioSection(changed,"contact_info",p=>({...p,whatsapp:"9876543210"}));
 assert.deepEqual(validateSiteDocument(result,schema,{publish:true}),[]);
 assert.equal(document.sections.find(s=>s.type==="products").props.items.length,2);
 for(const section of document.sections.filter(s=>!["products","contact_info"].includes(s.type)))assert.equal(result.sections.find(s=>s.id===section.id),section);
 assert.deepEqual(result.metadata,document.metadata);
});
