import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=p=>readFileSync(new URL("../../src/site-studio/"+p,import.meta.url),"utf8");
test("both selected-template and publish surfaces render the same plan component",()=>{
 const s=read("commercial/CommercialPriceShowcase.jsx");
 assert.match(s,/<PublishingPlanReview client=\{client\} packageId=\{packageId\} templateName=\{templateName\}\/>/);
 assert.match(s,/<PublishingPlanReview client=\{client\} draftId=\{draftId\} packageId=\{packageId\}/);
 assert.match(s,/trialStatus==="eligible"/);
 assert.match(s,/is-trial-unavailable/);
 assert.match(s,/Proposed monthly price · not available to purchase yet/);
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
 assert.match(easy,/\[data-av-path\]:focus-visible\{outline:/);
 assert.doesNotMatch(advanced,/\[data-av-selected="true"\]\{[^}]*outline:/);
 assert.match(advanced,/\[data-av-selected="true"\]\[data-av-path\]\{[^}]*outline:/);
 assert.doesNotMatch(pro,/\[data-professional-selected="true"\]\{[^}]*outline:/);
 assert.match(pro,/\.professional-selection-frame\{[^}]*outline:/);
});
