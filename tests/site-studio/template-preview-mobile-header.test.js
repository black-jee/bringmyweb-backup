import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const cssPath = new URL("../../src/site-studio/site-studio-app.css", import.meta.url);
const workspacePath = new URL("../../src/site-studio/SiteStudioWorkspace.jsx", import.meta.url);

test("Template Preview mobile header wraps controls without changing its actions", async () => {
  const css = await readFile(cssPath, "utf8");
  const source = await readFile(workspacePath, "utf8");
  const mobileStart = css.indexOf("@media(max-width:680px){\n  .studio-template-preview>.studio-nav{");
  assert.notEqual(mobileStart, -1, "Template Preview should define a narrow-screen header layout");
  const mobileEnd = css.indexOf("\n}", mobileStart);
  assert.notEqual(mobileEnd, -1, "Template Preview mobile rule should close");
  const mobileCss = css.slice(mobileStart, mobileEnd);
  for (const declaration of ["flex-wrap:wrap", "height:auto", "padding:12px 14px"]) {
    assert.ok(mobileCss.includes(declaration), "missing mobile header declaration: " + declaration);
  }
  assert.ok(mobileCss.includes(".studio-template-preview>.studio-nav .studio-brand{min-width:0;flex:1 1 100%;order:2;justify-content:center;text-align:center;overflow-wrap:anywhere}"));
  assert.ok(mobileCss.includes(".studio-template-preview>.studio-nav .studio-primary{min-height:46px;flex:1 1 100%;order:3;}"));
  const previewStart = css.lastIndexOf("/* Template Preview page refresh");
  const previewCss = css.slice(previewStart);
  assert.match(previewCss, /\.studio-template-preview>\.studio-nav \.studio-primary\{min-height:44px;border:1px solid #4C1D95;background:#6D28D9;color:#fff\}/);
  assert.doesNotMatch(previewCss.split("/* Private Enquiries inbox refresh")[0], /studio-template-preview[^\\n]*linear-gradient/);
  assert.ok(source.includes('setScreen("templates")'));
  assert.ok(source.includes("createSite(selectedTemplateId, selectedDocument)"));
  assert.ok(source.includes('setPreviewViewport("desktop")'));
  assert.ok(source.includes('setPreviewViewport("mobile")'));
  assert.ok(source.includes('setPreviewViewport("tablet")'));
});
