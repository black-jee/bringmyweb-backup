import test from "node:test";
import assert from "node:assert/strict";
import { analyzeHtmlSource } from "../../src/site-studio/importer/html-source-analyzer.js";

function element(tagName, attributes = {}, children = []) {
  return {
    nodeType: 1,
    tagName: tagName.toUpperCase(),
    attributes: Object.entries(attributes).map(([name, value]) => ({ name, value })),
    childNodes: children,
    getAttribute(name) { return attributes[name] ?? null; },
    textContent: children.filter((child) => child.nodeType === 3).map((child) => child.nodeValue).join(" ")
  };
}
const textNode = (nodeValue) => ({ nodeType: 3, nodeValue });

function parserFor(body, { scripts = [], styles = [], links = [], title = "Imported residence", description = "A source page" } = {}) {
  return class {
    parseFromString() {
      return {
        body,
        querySelectorAll(selector) {
          if (selector === "script") return scripts;
          if (selector === "style") return styles;
          if (selector === 'link[rel="stylesheet"]') return links;
          return [];
        },
        querySelector(selector) {
          if (selector === "title") return { textContent: title };
          if (selector === 'meta[name="description"]') return { getAttribute: () => description };
          return null;
        }
      };
    }
  };
}

test("analyzes editable content, safe inline styles and image assets", () => {
  const body = element("body", {}, [
    element("main", { id: "home", class: "page shell" }, [
      element("h1", {}, [textNode("A considered home")]),
      element("p", { style: "color:#222; position:relative; background-image:url(https://bad.test/x); mask-image:u\\72l(https://escaped.test/x)" }, [textNode("Light, space and detail")]),
      element("img", { src: "https://images.example.test/home.webp", alt: "Living room", onclick: "alert(1)" })
    ])
  ]);
  const result = analyzeHtmlSource("<!doctype html><html></html>", { DOMParser: parserFor(body) });
  assert.equal(result.source.title, "Imported residence");
  assert.equal(result.tree.tag, "body");
  assert.equal(result.tree.children[0].tag, "main");
  assert.equal(result.tree.children[0].attributes.className, "page shell");
  assert.deepEqual(result.tree.children[0].children[1].attributes.style, { color: "#222", position: "relative" });
  assert.equal(result.assets.length, 1);
  assert.equal(result.assets[0].alt, "Living room");
  assert.equal("onclick" in result.tree.children[0].children[2].attributes, false);
});

test("does not execute scripts and reports behavior that needs platform mapping", () => {
  const body = element("body", {}, [
    element("form", { action: "https://example.test/submit" }, [
      element("input", { type: "email", name: "email", placeholder: "Email address" }),
      element("button", {}, [textNode("Request details")])
    ])
  ]);
  const result = analyzeHtmlSource("<html></html>", {
    DOMParser: parserFor(body, { scripts: [{}, {}] })
  });
  assert.equal(result.interactions.length, 2);
  assert.ok(result.warnings.some((warning) => warning.code === "javascript_not_executed"));
  assert.ok(result.warnings.some((warning) => warning.code === "form_requires_platform_mapping"));
  assert.equal(result.readyForCompilation, false);
});

test("rejects empty and oversized HTML sources", () => {
  assert.throws(() => analyzeHtmlSource(" "), /complete HTML source/);
  assert.throws(() => analyzeHtmlSource("x".repeat(1_500_001), { DOMParser: class {} }), /1.5 MB/);
});

test("preserves allowlisted inline SVG shapes and safe presentation attributes", () => {
  const body = element("body", {}, [
    element("svg", { viewBox: "0 0 24 24", width: "24", height: "24", fill: "none", "aria-hidden": "true" }, [
      element("path", { d: "M3 12 L21 12", stroke: "currentColor", "stroke-width": "2", "stroke-linecap": "round" })
    ])
  ]);
  const result = analyzeHtmlSource("<html></html>", { DOMParser: parserFor(body) });
  const svg = result.tree.children[0];
  const path = svg.children[0];
  assert.equal(svg.tag, "svg");
  assert.equal(svg.attributes.viewBox, "0 0 24 24");
  assert.equal(svg.attributes.width, 24);
  assert.equal(svg.attributes["aria-hidden"], "true");
  assert.equal(path.tag, "path");
  assert.equal(path.attributes.d, "M3 12 L21 12");
  assert.equal(path.attributes.stroke, "currentColor");
  assert.equal(path.attributes["stroke-width"], "2");
  assert.equal(path.attributes["stroke-linecap"], "round");
  assert.equal(result.warnings.some((warning) => warning.code === "unsupported_element"), false);
});

test("drops external SVG paint references instead of importing them", () => {
  const body = element("body", {}, [
    element("svg", { viewBox: "0 0 24 24" }, [
      element("path", { d: "M0 0 L24 24", fill: "url(https://bad.test/paint.svg#paint)" })
    ])
  ]);
  const result = analyzeHtmlSource("<html></html>", { DOMParser: parserFor(body) });
  assert.equal("fill" in result.tree.children[0].children[0].attributes, false);
});

test("preserves safe responsive image srcset candidates and drops unsafe candidates", () => {
  const body = element("body", {}, [
    element("img", {
      src: "https://images.example.test/hero-800.webp",
      srcset: "https://images.example.test/hero-400.webp 400w, https://images.example.test/hero-1200.webp 1200w",
      alt: "Residence exterior"
    })
  ]);
  const result = analyzeHtmlSource("<html></html>", { DOMParser: parserFor(body) });
  const image = result.tree.children[0];
  assert.equal(image.attributes.srcSet, "https://images.example.test/hero-400.webp 400w, https://images.example.test/hero-1200.webp 1200w");
});

test("rejects responsive source sets containing active or data URL schemes", () => {
  const body = element("body", {}, [
    element("img", { srcset: "https://images.example.test/a.webp 1x, data:image/svg+xml,evil 2x" })
  ]);
  const result = analyzeHtmlSource("<html></html>", { DOMParser: parserFor(body) });
  assert.equal("srcSet" in result.tree.children[0].attributes, false);
});


test("inventories srcset-only images with source filename and alt text", () => {
  const body = element("body", {}, [
    element("img", { srcset: "https://cdn.example.test/images/hero-large.webp 1200w, https://cdn.example.test/images/hero-small.webp 400w", alt: "Sky villa exterior" })
  ]);
  const result = analyzeHtmlSource("<html></html>", { DOMParser: parserFor(body) });
  assert.equal(result.assets.length, 1);
  assert.equal(result.assets[0].src, "");
  assert.match(result.assets[0].srcSet, /hero-large.webp 1200w/);
  assert.equal(result.assets[0].filename, "hero-large.webp");
  assert.equal(result.assets[0].alt, "Sky villa exterior");
});


test("preserves native form labels, required flags and textarea row counts", () => {
  const body = element("body", {}, [
    element("label", { for: "customer-name" }, [textNode("Your Full Name")]),
    element("input", { id: "customer-name", type: "text", required: "" }),
    element("textarea", { rows: "3", required: "" }, [textNode("Notes")])
  ]);
  const result = analyzeHtmlSource("<html></html>", { DOMParser: parserFor(body) });
  assert.equal(result.tree.children[0].attributes.htmlFor, "customer-name");
  assert.equal(result.tree.children[1].attributes.required, true);
  assert.equal(result.tree.children[2].attributes.rows, 3);
  assert.equal(result.tree.children[2].attributes.required, true);
});

test("preserves native form labels, required flags and textarea row counts", () => {
  const body = element("body", {}, [
    element("label", { for: "customer-name" }, [textNode("Your Full Name")]),
    element("input", { id: "customer-name", type: "text", required: "" }),
    element("textarea", { rows: "3", required: "" }, [textNode("Notes")])
  ]);
  const result = analyzeHtmlSource("<html></html>", { DOMParser: parserFor(body) });
  assert.equal(result.tree.children[0].attributes.htmlFor, "customer-name");
  assert.equal(result.tree.children[1].attributes.required, true);
  assert.equal(result.tree.children[2].attributes.rows, 3);
  assert.equal(result.tree.children[2].attributes.required, true);
});
