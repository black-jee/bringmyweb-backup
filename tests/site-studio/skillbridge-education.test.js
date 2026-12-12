import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { validatePackageManifest, validateSiteDocument } from "../../src/site-studio/schema/validate-site-document.js";
import MANIFEST from "../../src/site-studio/packages/skillbridge-education/schema.json" with { type: "json" };
import DOCUMENT from "../../src/site-studio/packages/skillbridge-education/default-data.json" with { type: "json" };

const source = name => readFile(new URL("../../src/site-studio/packages/skillbridge-education/" + name, import.meta.url), "utf8");

test("SkillBridge has a valid independent manifest and starter document", () => {
  assert.equal(MANIFEST.packageId, "tpl_skillbridge_education_v1");
  assert.deepEqual(validatePackageManifest(MANIFEST), []);
  assert.deepEqual(validateSiteDocument(DOCUMENT, MANIFEST), []);
});

test("SkillBridge has three editable courses and no invented faculty or reviews", () => {
  const sections = Object.fromEntries(DOCUMENT.sections.map(s => [s.type, s]));
  assert.equal(sections.services.props.items.length, 3);
  assert.equal(sections.portfolio.enabled, false);
  assert.deepEqual(sections.portfolio.props.items, []);
  assert.equal(sections.testimonials.enabled, false);
  assert.deepEqual(sections.testimonials.props.items, []);
  assert.equal(sections.enquiry_form.enabled, true);
});

test("starter navigation and course links point to enabled sections", () => {
  const targets = new Set(DOCUMENT.sections.filter(s => s.enabled).map(s => "#" + s.id));
  for (const item of DOCUMENT.sections.find(s => s.type === "header").props.navItems) assert.ok(targets.has(item.url));
  for (const item of DOCUMENT.sections.find(s => s.type === "services").props.items) assert.ok(targets.has(item.ctaHref));
});

test("all declared layouts are editable and preserve schema validity", () => {
  for (const definition of MANIFEST.sections) {
    const variants = definition.propsSchema.properties.layoutVariant?.enum;
    if (!variants) continue;
    assert.deepEqual(definition.editor.find(f => f.path === "props.layoutVariant").options, variants);
    for (const variant of variants) {
      const draft = structuredClone(DOCUMENT);
      const section = draft.sections.find(s => s.type === definition.type);
      section.props.layoutVariant = variant;
      assert.deepEqual(validateSiteDocument(draft, MANIFEST), [], definition.type + ":" + variant);
    }
  }
});

test("admission form uses validated callback with synchronous lock", async () => {
  const code = await source("Template.jsx");
  assert.match(code,/payload=skillFormPayload\(/);
  const native=await source("flow-form.js");
  assert.match(native,/validateEnquiryContact\(input\)/);
  assert.ok(native.indexOf("validateEnquiryContact(input)")<native.indexOf("return buildDimwEnquiryPayload(input)"));
  assert.ok(code.indexOf("payload=skillFormPayload(")<code.indexOf("submitLock.current=true;"));
  assert.match(code, /await onSubmitEnquiry\(payload\)/);
  assert.match(code, /if\(preview\|\|typeof onSubmitEnquiry!=="function"\|\|submitLock.current\) return/);
  assert.match(code, /submitLock.current=true;setBusy\(true\)/);
  assert.match(code, /finally\{submitLock.current=false;setBusy\(false\);\}/);
  assert.doesNotMatch(code, /dangerouslySetInnerHTML|innerHTML\s*=/);
});

test("SkillBridge styles are scoped and support reduced motion", async () => {
  const css = await source("styles.css");
  assert.match(css, /\.skillbridge-template\s*\{/);
  assert.doesNotMatch(css, /\.leadflow-template|(^|\})\s*:root\s*\{/);
  assert.match(css, /prefers-reduced-motion/);
});

test("registry resolves SkillBridge through the shared renderer contract", async () => {
  const registry = await readFile(new URL("../../src/site-studio/packages/registry.js", import.meta.url), "utf8");
  assert.match(registry, /id: SKILLBRIDGE_SCHEMA\.packageId/);
  assert.match(registry, /Renderer: SkillBridgeEducationTemplate/);
});

import {SKILL_STYLES,SKILL_PALETTES,applySkillStyle,applySkillPalette,skillPalette,skillThemeVariables} from "../../src/site-studio/packages/skillbridge-education/design-presets.js";
test("all academy styles preserve content and validate against the existing manifest",()=>{for(const id of Object.keys(SKILL_STYLES)){const d=applySkillStyle(DOCUMENT,id);assert.deepEqual(validateSiteDocument(d,MANIFEST),[]);assert.deepEqual(d.sections.map(s=>({...s,props:Object.fromEntries(Object.entries(s.props).filter(([k])=>k!=="layoutVariant"))})),DOCUMENT.sections.map(s=>({...s,props:Object.fromEntries(Object.entries(s.props).filter(([k])=>k!=="layoutVariant"))})));}});
test("six academy palettes update only theme metadata and keep all course content",()=>{for(const id of Object.keys(SKILL_PALETTES)){const d=applySkillPalette(DOCUMENT,id);assert.equal(skillPalette(d),id);assert.equal(skillThemeVariables(d)["--dimw-primary"],SKILL_PALETTES[id].accent);assert.deepEqual(d.sections,DOCUMENT.sections);assert.deepEqual(validateSiteDocument(d,MANIFEST),[]);}});

test("all twenty admission appearance and layout combinations keep the existing schema and fields",()=>{const def=MANIFEST.sections.find(s=>s.type==="enquiry_form");for(const layout of def.propsSchema.properties.layoutVariant.enum)for(const style of def.propsSchema.properties.formStyle.enum){const d=structuredClone(DOCUMENT),f=d.sections.find(s=>s.type==="enquiry_form");f.props.layoutVariant=layout;f.props.formStyle=style;assert.deepEqual(validateSiteDocument(d,MANIFEST),[]);}});
