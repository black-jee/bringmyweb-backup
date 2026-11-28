import test from "node:test";
import assert from "node:assert/strict";
import { buildAdvancedElementLayoutCss } from "../../src/site-studio/renderer/advanced-element-layout-css.js";

const document = {
  sections: [{ id: "section_one", type: "hero", props: {} }],
  metadata: {
    advancedEditor: {
      elements: {
        section_one: {
          elementLayouts: {
            "props.headline": { x: 120, y: 30, width: 480, rotation: 2 }
          },
          responsiveElementLayouts: {
            tablet: { "props.headline": { x: 60, width: 360 } },
            mobile: { "props.headline": { y: 8, width: 280, height: 90 } }
          }
        }
      }
    }
  }
};

test("published renderer CSS applies desktop base element geometry", () => {
  const css = buildAdvancedElementLayoutCss(document);
  assert.match(css, /\[data-av-path="props\.headline"\]\{translate:120px 30px;rotate:2deg;width:480px;box-sizing:border-box;position:relative\}/);
});

test("published renderer CSS emits tablet and mobile overrides with inherited properties", () => {
  const css = buildAdvancedElementLayoutCss(document);
  assert.match(css, /@media \(min-width:681px\) and \(max-width:1024px\)/);
  assert.match(css, /translate:60px 30px;rotate:2deg;width:360px;box-sizing:border-box;position:relative/);
  assert.match(css, /@media \(max-width:680px\)/);
  assert.match(css, /translate:120px 8px;rotate:2deg;width:280px;height:90px;box-sizing:border-box;position:relative/);
});

test("published renderer clamps legacy geometry with the same rules as the editor", () => {
  const unsafe = structuredClone(document);
  unsafe.metadata.advancedEditor.elements.section_one.elementLayouts["props.headline"] = {
    x: Number.NaN, y: -5000, rotation: 270, width: 9000, height: 90
  };
  const css = buildAdvancedElementLayoutCss(unsafe);
  assert.doesNotMatch(css, /NaN|Infinity/);
  assert.match(css, /translate:0px -2000px;rotate:180deg;width:2000px;height:90px/);
});


test("responsive CSS scopes identical element paths to their own section roots", () => {
  const multi = {
    sections: [
      { id: "hero_section", type: "hero", props: {} },
      { id: "about_section", type: "about", props: {} },
      { id: "enquiry_section", type: "enquiry_form", props: {} }
    ],
    metadata: {
      advancedEditor: {
        elements: {
          hero_section: { elementLayouts: { "props.title": { x: 10 } } },
          about_section: { elementLayouts: { "props.title": { x: 90 } } },
          enquiry_section: { responsiveElementLayouts: { mobile: { "props.title": { y: 30 } } } }
        }
      }
    }
  };
  const css = buildAdvancedElementLayoutCss(multi);
  assert.match(css, /#sec_hero \[data-av-path="props\.title"\]\{translate:10px 0px/);
  assert.match(css, /#sec_about \[data-av-path="props\.title"\]\{translate:90px 0px/);
  assert.match(css, /#sec_enquiry \[data-av-path="props\.title"\]\{translate:0px 30px/);
});


test("published renderer ignores malformed metadata paths that could break out of CSS attribute selectors", () => {
  const unsafe = structuredClone(document);
  unsafe.metadata.advancedEditor.elements.section_one.elementLayouts = {
    'props.headline"]{color:red}/*': { x: 10 },
    "props.headline": { x: 20 }
  };
  const css = buildAdvancedElementLayoutCss(unsafe);
  assert.match(css, /data-av-path="props\.headline"\]\{translate:20px 0px/);
  assert.doesNotMatch(css, /color:red/);
  assert.doesNotMatch(css, /headline"\]\{color/);
});


test("published responsive CSS preserves section padding and grid columns for every viewport", () => {
  const styled = {
    sections: [{ id: "hero_section", type: "hero", props: {} }],
    metadata: { advancedEditor: { elements: { hero_section: { responsive: {
      desktop: { padding: 24, columns: 2 },
      tablet: { padding: 16, columns: 3 },
      mobile: { padding: 8, columns: 1 }
    } } } } }
  };
  const css = buildAdvancedElementLayoutCss(styled);
  assert.match(css, /#sec_hero\{padding:24px\}/);
  assert.match(css, /#sec_hero \.ss-card-grid,#sec_hero \.ss-highlights,#sec_hero \.ss-gallery-grid,#sec_hero \.solstice-menu-grid,#sec_hero \.solstice-gallery-grid,#sec_hero \.solstice-review-grid,#sec_hero \.solstice-stats\{grid-template-columns:repeat\(2,minmax\(0,1fr\)\)\}/);
  assert.doesNotMatch(css, /,\.ss-highlights\{|,\.solstice-review-grid\{/);
  assert.match(css, /@media \(min-width:681px\) and \(max-width:1024px\)[\s\S]*#sec_hero\{padding:16px\}/);
  assert.match(css, /@media \(max-width:680px\)[\s\S]*#sec_hero\{padding:8px\}/);
  assert.match(css, /repeat\(1,minmax\(0,1fr\)\)/);
});

test("published responsive section CSS ignores invalid legacy style metadata", () => {
  const unsafe = {
    sections: [{ id: "hero_section", type: "hero", props: {} }],
    metadata: { advancedEditor: { elements: { hero_section: { responsive: {
      mobile: { padding: "12px; color:red", columns: 99 }
    } } } } }
  };
  const css = buildAdvancedElementLayoutCss(unsafe);
  assert.doesNotMatch(css, /color:red|repeat\(99/);
});


test("published responsive CSS preserves all supported section settings at each viewport", () => {
  const styled = {
    sections: [{ id: "hero_section", type: "hero", props: {} }],
    metadata: { advancedEditor: { elements: { hero_section: { responsive: {
      desktop: { width: "100%", minHeight: 600, padding: 24, gap: "1.5rem", align: "center", justify: "space-between", columns: 2 },
      tablet: { width: "90%", minHeight: "50vh", padding: 16, gap: 12, align: "start", justify: "end", columns: 3 },
      mobile: { width: "100%", minHeight: "auto", padding: 8, gap: "8px", align: "stretch", justify: "center", columns: 1 }
    } } } } }
  };
  const css = buildAdvancedElementLayoutCss(styled);
  assert.match(css, /#sec_hero\{width:100%\}/);
  assert.match(css, /#sec_hero\{min-height:600px\}/);
  assert.match(css, /#sec_hero\{padding:24px\}/);
  assert.match(css, /#sec_hero\{gap:1\.5rem\}/);
  assert.match(css, /#sec_hero\{align-items:center\}/);
  assert.match(css, /#sec_hero\{justify-content:space-between\}/);
  assert.match(css, /@media \(min-width:681px\) and \(max-width:1024px\)[\s\S]*#sec_hero\{width:90%\}/);
  assert.match(css, /#sec_hero\{min-height:50vh\}/);
  assert.match(css, /#sec_hero\{align-items:start\}/);
  assert.match(css, /#sec_hero\{justify-content:flex-end\}/);
  assert.match(css, /@media \(max-width:680px\)[\s\S]*#sec_hero\{min-height:auto\}/);
  assert.match(css, /#sec_hero\{align-items:stretch\}/);
  assert.match(css, /#sec_hero\{justify-content:center\}/);
  assert.match(css, /repeat\(1,minmax\(0,1fr\)\)/);
});

test("published responsive CSS rejects unsafe or out-of-range section dimensions", () => {
  const unsafe = {
    sections: [{ id: "hero_section", type: "hero", props: {} }],
    metadata: { advancedEditor: { elements: { hero_section: { responsive: {
      mobile: { width: "100%;color:red", minHeight: -1, padding: "url(evil)", gap: 9000, align: "unsafe", justify: "left", columns: 99 }
    } } } } }
  };
  const css = buildAdvancedElementLayoutCss(unsafe);
  assert.doesNotMatch(css, /color:red|url\(evil\)|gap:9000|min-height:-1|align-items:unsafe|justify-content:left|repeat\(99/);
});


test("published element dimensions use the editor box model for predictable resize parity", () => {
  const styled = structuredClone(document);
  styled.metadata.advancedEditor.elements.section_one.elementLayouts["props.headline"] = { width: 480, height: 120 };
  const css = buildAdvancedElementLayoutCss(styled);
  assert.match(css, /width:480px;height:120px;box-sizing:border-box;position:relative/);
});

test("published element sizing makes inline text targets resizable without changing block targets", () => {
  const styled = structuredClone(document);
  styled.metadata.advancedEditor.elements.section_one.elementLayouts["props.inlineText"] = { width: 240, height: 48 };
  const css = buildAdvancedElementLayoutCss(styled);
  assert.ok(css.includes(':is(span,a,strong,em,small,b,i,label,abbr,cite,code)[data-av-path="props.inlineText"]{display:inline-block}'));
  assert.ok(!css.includes('h1[data-av-path="props.headline"]{display:inline-block}'));
});
