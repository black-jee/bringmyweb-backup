import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=p=>readFileSync(new URL("../../src/site-studio/"+p,import.meta.url),"utf8");
test("both selected-template and publish surfaces render the same plan component",()=>{
 const s=read("commercial/CommercialPriceShowcase.jsx");
 assert.match(s,/<PublishingPlanReview client=\{client\} packageId=\{packageId\} templateName=\{templateName\} checkoutUi=\{checkoutUi\} flexUi=\{flexUi\}\/>/);
 assert.match(s,/<PublishingPlanReview client=\{client\} draftId=\{draftId\} packageId=\{packageId\}/);
 assert.match(s,/trialStatus==="eligible"/);
 assert.match(s,/is-trial-unavailable/);
 assert.match(s,/card.source==="proposal"\?"Reference price only\."/);
 assert.match(s,/card.paymentEnabled\?"30 days of access\. Exact price confirmed at checkout\.":"Catalogue price · checkout not yet available for this account\."/);
 assert.doesNotMatch(s,/commercial_test_prepare_quote|commercial_test_reserve_quote/);
});
test("Creative Studio canvas has no injected outline or hover outline and keyboard focus remains",()=>{
 const s=read("editor/StackModeDirectWorkspace.jsx"),css=read("editor/stack-mode-direct.css");
 assert.doesNotMatch(s,/selectedSection \? <style>[\s\S]*?outline:2px solid/);
 assert.doesNotMatch(css,/\[data-section-id\]:hover[^{}]*\{[^}]*outline:/);
 assert.match(css,/\[data-section-id\]:focus-visible\{outline:2px solid/);
});
test("Easy, Advanced and Professional editing remove decorative section outlines without removing precision controls",()=>{
 const easy=read("editor/easy-editing.css"),advanced=read("advanced-editor/advanced-visual-editor.css"),pro=read("professional-editor/professional-editor.css");
 assert.doesNotMatch(easy,/\[data-easy-selected="true"\]\{outline:/);
 assert.match(easy,/\[data-flow-edition="true"\][^\n]*\[data-easy-selected="true"\]\[data-av-path\]\{outline:/);
 assert.match(easy,/\[data-av-path\]:focus-visible\{outline:/);
 assert.doesNotMatch(advanced,/\[data-av-selected="true"\]\{[^}]*outline:/);
 assert.match(advanced,/\[data-av-selected="true"\]\[data-av-path\]\{[^}]*outline:/);
 assert.doesNotMatch(pro,/\[data-professional-selected="true"\]\{[^}]*outline:/);
 assert.match(pro,/\.professional-selection-frame\{[^}]*outline:/);
});

test("only published released cards can select a plan; checkout retains quote and reservation protections",()=>{
 const review=read("commercial/CommercialPriceShowcase.jsx"),checkout=read("commercial/CommercialCheckout.jsx"),workspace=read("SiteStudioWorkspace.jsx");
 assert.match(review,/const selectionReady=publish&&released&&typeof onSelectPlan==="function"&&!loading&&!failed/);
 assert.match(review,/card.kind==="monthly"\?card.paymentEnabled===true:card.verified/);
 assert.match(review,/onSelect\(\{kind:"flex",days:result.days,totalMinor:result.totalMinor,unspentMinor:result.unspentMinor\}\)/);
 assert.match(checkout,/selectedPublishingTerm\(requestedSelection,state\)/);
 assert.match(checkout,/if\(!pendingSelection\|\|!state\|\|busy\|\|disabled\)return/);
 assert.match(checkout,/if\(lock.current\|\|disabled\|\|pendingSelection\)return/);
 assert.match(checkout,/commercial_test_prepare_monthly_quote/);
 assert.match(checkout,/commercial_test_reserve_quote/);
 assert.match(checkout,/await confirmPayment\(/);
 assert.match(workspace,/requestedSelection=\{commercialSelection\?\.draftId===activeDraft.draftId\?commercialSelection.choice:null\}/);
 assert.match(workspace,/if\(screen!=="publish-plans"\)setCommercialSelection\(null\)/);
});
