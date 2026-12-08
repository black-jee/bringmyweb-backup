import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {BIO_PALETTES,BIO_STYLES,BIO_HEADERS,BIO_PRODUCTS,BIO_FONTS,BIO_BUTTONS,applyBioStyle,applyBioDesign,resolveBioDesign,bioThemeVariables} from "../../src/site-studio/packages/bio-studio/design-presets.js";
import {validateSiteDocument} from "../../src/site-studio/schema/validate-site-document.js";
const base=new URL("../../src/site-studio/packages/bio-studio/",import.meta.url);
const doc=JSON.parse(await readFile(new URL("default-data.json",base),"utf8")),schema=JSON.parse(await readFile(new URL("schema.json",base),"utf8"));
test("six styles and twelve palettes preserve exact content and remain schema valid",()=>{
 assert.equal(Object.keys(BIO_STYLES).length,6);assert.equal(Object.keys(BIO_PALETTES).length,12);
 for(const id of Object.keys(BIO_STYLES)){const next=applyBioStyle(doc,id);assert.equal(next.sections,doc.sections);assert.equal(next.site,doc.site);assert.equal(next.registration,doc.registration);assert.deepEqual(validateSiteDocument(next,schema,{publish:true}),[]);}
 for(const palette of Object.keys(BIO_PALETTES)){const next=applyBioDesign(doc,{palette});assert.equal(resolveBioDesign(next).palette,palette);assert.equal(next.sections,doc.sections);}
});
test("all independent layout/font/button options resolve and invalid values fail safely",()=>{
 for(const [key,options] of [["header",BIO_HEADERS],["products",BIO_PRODUCTS],["font",BIO_FONTS],["button",BIO_BUTTONS]])for(const value of options)assert.equal(resolveBioDesign(applyBioDesign(doc,{[key]:value}))[key],value);
 assert.throws(()=>applyBioStyle(doc,"__proto__"));assert.throws(()=>applyBioDesign(doc,{palette:"__proto__"}));assert.equal(resolveBioDesign({metadata:{theme:{preset:"bad"},bioDesign:{header:"bad"}}}).palette,"rose");
 assert.equal(bioThemeVariables("luxury")["--bio-onAccent"],"#181818");
});
