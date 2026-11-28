import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(
  new URL("../../src/site-studio/advanced-editor/AdvancedVisualEditor.jsx", import.meta.url),
  "utf8"
);

test("selection measurement scopes sectionRoot across ResizeObserver setup and callback", () => {
  const effectStart = source.indexOf(
    "useEffect(() => {\n    const root = canvasRef.current;\n    if (!root || !selectedSection || !selectedElementPath)"
  );
  assert.notEqual(effectStart, -1, "selection measurement effect must exist");

  const effectEnd = source.indexOf(
    "\n  }, [selectedSection, selectedElementPath, selectedElementPaths, document, viewport, zoom]);",
    effectStart
  );
  assert.notEqual(effectEnd, -1, "selection measurement effect must have its expected dependency boundary");

  const effect = source.slice(effectStart, effectEnd);
  const sectionRootDeclaration = effect.indexOf(
    'const sectionRoot = root.querySelector("#" + CSS.escape(sectionDomId(selectedSection.type)));'
  );
  const measureDeclaration = effect.indexOf("const measure = () => {");

  assert.ok(sectionRootDeclaration >= 0, "sectionRoot must be declared in the effect scope");
  assert.ok(measureDeclaration > sectionRootDeclaration, "measure must close over the effect-scoped sectionRoot");
  assert.match(effect, /sectionRoot\.querySelector\(/, "measurement must query within the selected section");
  assert.match(effect, /resizeObserver\?\.observe\(sectionRoot\)/, "ResizeObserver must observe the selected section root");
  assert.match(effect, /resizeObserver\?\.disconnect\(\)/, "ResizeObserver must disconnect during cleanup");
});
