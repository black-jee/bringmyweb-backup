import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
const root = new URL("../../", import.meta.url);
const source = await readFile(new URL("src/site-studio/SiteStudioPublicApp.jsx", root), "utf8");
for (const [id, folder] of [["tpl_dimw_universal_business_v1","dimw-universal-business"],["tpl_leadflow_digital_agency_v1","leadflow-digital-agency"],["tpl_skillbridge_education_v1","skillbridge-education"],["tpl_biostudio_v1","bio-studio"]]) {
  test("public renderer exists for " + id, async () => {
    assert.ok(source.includes(id + ': () => import("./packages/' + folder + '/Template.jsx")'));
    const template = await readFile(new URL("src/site-studio/packages/" + folder + "/Template.jsx",root),"utf8");
    assert.match(template,/export default\s+/);
  });
}
