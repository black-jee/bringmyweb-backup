import test from "node:test";
import assert from "node:assert/strict";
import { buildShowcaseSectionPreviewDocument } from "../../src/site-studio/packages/showcase-preview-document.js";

test("showcase preview document embeds the actual renderer markup and focuses a registered section", () => {
  const html = buildShowcaseSectionPreviewDocument({
    markup: '<main><section id="sec_gallery">Real gallery</section></main>',
    packageStyles: ".gallery{display:grid}",
    fontStylesheet: "https://fonts.googleapis.com/css2?family=Inter",
    sectionType: "gallery"
  });
  assert.match(html, /Real gallery/);
  assert.match(html, /\.gallery\{display:grid\}/);
  assert.match(html, /fonts\.googleapis\.com/);
  assert.match(html, /getElementById\("sec_" \+ sectionType\)/);
  assert.match(html, /window\.scrollTo/);
  assert.match(html, /site-studio-showcase-ready/);
  assert.match(html, /site-studio-showcase-missing/);
  assert.match(html, /window\.parent\.postMessage/);
});

test("showcase preview document rejects non-HTTPS font stylesheets and safely serializes section names", () => {
  const html = buildShowcaseSectionPreviewDocument({
    markup: "<main>Actual page</main>",
    fontStylesheet: "javascript:alert(1)",
    sectionType: "</script><script>alert(1)</script>"
  });
  assert.doesNotMatch(html, /href="javascript:/);
  assert.ok(html.includes("\\u003c/script"));
  assert.match(html, /Actual page/);
});

test("static showcase fallbacks are restricted to approved local images",()=>{
  const html=buildShowcaseSectionPreviewDocument({markup:'<img data-sample-fallback="/sample-content/study.svg" src="https://images.pexels.com/photo.jpg">'});
  assert.match(html,/document.addEventListener\("error"/);
  assert.match(html,/image.getAttribute\("data-sample-fallback"\)/);
  assert.match(html,/\.includes\(fallback\)/);
  assert.ok(html.indexOf('document.addEventListener("error"')<html.indexOf('</head>'));
});
