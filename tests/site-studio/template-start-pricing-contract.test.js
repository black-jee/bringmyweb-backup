import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=p=>readFileSync(new URL("../../src/site-studio/"+p,import.meta.url),"utf8");
const workspace=read("SiteStudioWorkspace.jsx"),review=read("commercial/CommercialPriceShowcase.jsx"),home=read("commercial/BusinessHome.jsx");
const between=(s,a,b)=>{const start=s.indexOf(a),end=s.indexOf(b,start+1);assert.ok(start>=0&&end>start);return s.slice(start,end);};
test("landing and gallery remain free of plan catalogue displays",()=>{
 assert.doesNotMatch(home,/CommercialPriceGuide|CommercialPriceShowcase|TemplateStartReview|commercial_test_template_catalogue|prepare_quote|reserve_quote|startPaidCheckout|₹/);
 assert.match(home,/Illustrative sample/);
 assert.match(home,/Nothing was sent in this sample\./);
 assert.doesNotMatch(home,/fetch\s*\(|supabase\.|\.rpc\(/);
 const gallery=between(workspace,'if (screen === "templates")','if(screen==="template-start"');
 assert.doesNotMatch(gallery,/CommercialPriceGuide|CommercialPriceShowcase|TemplateStartReview/);
 assert.match(gallery,/showTemplateStart\(id,selectedPaletteId,"templates"\)/);
});
test("both use-template routes enter review without creating a draft",()=>{
 const open=between(workspace,"const showTemplateStart =","const createSite =");
 assert.match(open,/setScreen\("template-start"\)/);
 assert.doesNotMatch(open,/createSite\(|\.rpc\(|startTrialActivation|startPaidCheckout/);
 assert.match(workspace,/if\(COMMERCIAL_PRICING_PREVIEW\)\{showTemplateStart\(selectedTemplateId,previewThemePreset,"template-preview"\);return;\}/);
});
test("selected-template review is read-only, dynamic, and cannot block free editing on a price failure",()=>{
 const intro=between(review,"export function TemplateStartReview","export function CommercialPriceShowcase");
 const reviewHook=between(review,"function usePlanReview","function PlanValueStrip");
 assert.match(reviewHook,/client\.rpc\("commercial_test_template_catalogue",\{p_package:packageId\}\)/);
 assert.match(reviewHook,/validateCatalogue\(data,packageId\)/);
 assert.match(review,/cards\.map\(card=>/);
 assert.match(intro,/No plan selection or payment is collected here/);
 assert.match(review,/Editing does not start the trial/);
 assert.match(intro,/disabled=\{busy\} aria-busy=\{busy\} onClick=\{onContinue\}/);
 assert.doesNotMatch(review,/create_site_draft|reserve_quote|prepare_quote|startPaidCheckout|Razorpay/);
});
test("free-editor CTA preserves the selected palette and creates one private draft only after continue",()=>{
 const gate=between(workspace,'if(screen==="template-start"&&COMMERCIAL_PRICING_PREVIEW)','if (screen === "template-preview")');
 assert.match(gate,/onContinue=\{async\(\)=>/);
 assert.match(gate,/if\(busy\|\|templateStartLock\.current\|\|screenRef\.current!=="template-start"\)return/);
 assert.match(gate,/applyTemplatePreviewPalette\(selectedTemplateId,chosen\.defaultDocument,previewThemePreset\)/);
 assert.match(gate,/await createSite\(selectedTemplateId,selectedDocument\)/);
 assert.match(workspace,/replaceTemplateStartHistory\.current=true/);
 assert.match(workspace,/url\.searchParams\.set\("palette",previewThemePreset\)/);
});
