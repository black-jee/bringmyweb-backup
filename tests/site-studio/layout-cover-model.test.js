import test from "node:test";
import assert from "node:assert/strict";
import { getLayoutCoverLabels, getLayoutCoverShape } from "../../src/site-studio/editor/layout-cover-model.js";
import { SERVICES_DESIGNS, applyServicesDesign } from "../../src/site-studio/parts-library/services-designs.js";

test("service covers use customer content even when another collection is empty", () => {
  const section = { type: "services", props: { services: [], items: [{ title: "  Plumbing  " }, { title: " ", name: "Repairs" }, { name: "Installation" }, { name: "Extra" }] } };
  const before = structuredClone(section);
  assert.deepEqual(getLayoutCoverLabels(section), ["Plumbing", "Repairs", "Installation"]);
  assert.deepEqual(section, before);
});
test("section-specific collections outrank generic items", () => {
  assert.deepEqual(getLayoutCoverLabels({type:"pricing",props:{items:[{name:"Unrelated"}],plans:[{name:"Business"}]}}),["Business"]);
  assert.deepEqual(getLayoutCoverLabels({type:"faq",props:{questions:[{question:"Opening hours?"}]}}),["Opening hours?"]);
});
test("all six service designs have distinct cover shapes and preserve authored content", () => {
  assert.equal(new Set(SERVICES_DESIGNS.map(d=>getLayoutCoverShape(d.id))).size, 6);
  const section={id:"section",type:"services",props:{items:[{id:"service1",name:"Repairs",imageAssetId:"asset1"}]}};
  for(const design of SERVICES_DESIGNS) assert.deepEqual(applyServicesDesign(section,design.id),{...section,props:{...section.props,layoutVariant:design.id}});
});
test("blank content falls back to example labels",()=>{
  assert.deepEqual(getLayoutCoverLabels({type:"services",props:{services:[{title:" "}]}}),["Consultation","Custom solutions","Support"]);
});
