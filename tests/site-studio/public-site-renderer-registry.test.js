import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("public website renderer registry includes every newly released DIMW package", async () => {
  const source = await readFile(new URL("../../src/site-studio/SiteStudioPublicApp.jsx", import.meta.url), "utf8");

  assert.match(
    source,
    /tpl_dimw_universal_business_v1:\s*\(\)\s*=>\s*import\("\.\/packages\/dimw-universal-business\/Template\.jsx"\)/
  );
  assert.match(
    source,
    /tpl_leadflow_digital_agency_v1:\s*\(\)\s*=>\s*import\("\.\/packages\/leadflow-digital-agency\/Template\.jsx"\)/
  );
});

test("public website renderer keeps unknown packages unavailable instead of falling back to another template", async () => {
  const source = await readFile(new URL("../../src/site-studio/SiteStudioPublicApp.jsx", import.meta.url), "utf8");
  assert.match(source, /if \(!loader\) throw new Error\("This published website uses a template that is not available in this release\."\)/);
});
