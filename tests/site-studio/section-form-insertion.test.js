import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { placeSectionForm } from "../../src/site-studio/editor/section-form-insertion.js";
import { getUniversalFormRuntimeCapabilities } from "../../src/site-studio/forms/form-template-capabilities.js";
import { evaluateUniversalFormCompatibility } from "../../src/site-studio/forms/form-compatibility.js";
import { listUniversalFormLibraryDefinitions } from "../../src/site-studio/forms/universal-form-library.js";
import { createUniversalFormLibrarySection } from "../../src/site-studio/forms/form-insertion.js";
import { validateSiteDocument } from "../../src/site-studio/schema/validate-site-document.js";
import MANIFEST from "../../src/site-studio/packages/skillbridge-education/schema.json" with { type: "json" };
import DOCUMENT from "../../src/site-studio/packages/skillbridge-education/default-data.json" with { type: "json" };
const fixture = () => ({sections:[{id:"header",type:"header"},{id:"form",type:"enquiry_form",enabled:true,props:{title:"Existing"}},{id:"footer",type:"footer"}]});
const form = {id:"new_form",type:"universal_form",enabled:true,props:{formId:"contact-form"}};
test("adding a form preserves the original and keeps footer last",()=>{
 const doc=fixture();const original=structuredClone(doc);
 const next=placeSectionForm(doc,form,{anchorId:"form"});
 assert.deepEqual(next.sections.map(s=>s.id),["header","form","new_form","footer"]);
 assert.deepEqual(doc,original);
 assert.equal(next.sections[1],doc.sections[1]);
});
test("adding at footer or without selection inserts before footer",()=>{
 for(const anchorId of ["footer","","missing"]) assert.deepEqual(placeSectionForm(fixture(),form,{anchorId}).sections.map(s=>s.id),["header","form","new_form","footer"]);
});
test("repeated insertion of same identity is a no-op",()=>{
 const next=placeSectionForm(fixture(),form);
 assert.equal(placeSectionForm(next,form),next);
});
test("replacement preserves identity and visibility and cannot overwrite unrelated sections",()=>{
 const doc=fixture();doc.sections[1].enabled=false;
 const next=placeSectionForm(doc,form,{mode:"replace",anchorId:"form"});
 assert.equal(next.sections.length,3);
 assert.deepEqual(next.sections[1],{...form,id:"form",enabled:false});
 for(const anchorId of ["footer","header","missing"]) assert.equal(placeSectionForm(doc,form,{mode:"replace",anchorId}),doc);
});
test("SkillBridge accepts compatible form starters without replacing existing content",()=>{
 const runtime=getUniversalFormRuntimeCapabilities(MANIFEST.packageId);
 const compatible=listUniversalFormLibraryDefinitions().filter(form=>evaluateUniversalFormCompatibility({form,manifest:MANIFEST,runtime}).compatible);
 assert.ok(compatible.length>0);
 for(const definition of compatible){
   const section=createUniversalFormLibrarySection({manifest:MANIFEST,form:definition});
   const next=placeSectionForm(DOCUMENT,section);
   assert.deepEqual(validateSiteDocument(next,MANIFEST),[]);
 }
});
test("layout browsing does not apply until explicit confirmation",()=>{
 const source=readFileSync("src/site-studio/editor/StackModeDirectWorkspace.jsx","utf8");
 assert.ok(source.includes("onClick={() => previewDesignOption(design.id)}"));
 assert.ok(source.includes("onClick={() => applySelectedDesign(activeDesignId)}"));
 assert.ok(source.includes('onClick={() => openFormLibrary("add")}'));
 assert.ok(source.includes('onClick={() => openFormLibrary("replace")}'));
 assert.ok(source.includes("formInsertLock.current = true"));
});
test("multiple forms isolate field identifiers and lock concurrent submissions",()=>{
 const source=readFileSync("src/site-studio/forms/UniversalFormLibrarySection.jsx","utf8");
 assert.ok(source.includes('section.id + "-" + field.fieldId'));
 assert.ok(source.includes("htmlFor={fieldInputId(field)}"));
 assert.ok(source.includes("if (submitLock.current || busy"));
 assert.ok(source.indexOf("submitLock.current = true") < source.indexOf("await onSubmitUnifiedForm(envelope)"));
 assert.ok(source.includes("submitLock.current = false"));
});

test("first launch hides optional form library and guards both entry and selection",()=>{
 const source=readFileSync("src/site-studio/editor/StackModeDirectWorkspace.jsx","utf8");
 assert.match(source,/const FORM_LIBRARY_ENABLED = false;/);
 assert.match(source,/const openFormLibrary = \(mode = "add"\) => \{\s*if \(!FORM_LIBRARY_ENABLED\) return;/);
 assert.match(source,/const selectUniversalForm = \(form\) => \{\s*if \(!FORM_LIBRARY_ENABLED\) return;/);
 assert.ok(source.includes("FORM_LIBRARY_ENABLED && formLibraryOpen"));
 const controls=source.split("\n").filter(line=>line.includes('onClick={() => openFormLibrary('));
 assert.equal(controls.length,4);
 assert.ok(controls.every(line=>line.includes("FORM_LIBRARY_ENABLED")));
 assert.ok(source.includes('onClick={() => setFormCustomizerOpen(true)}'));
});
