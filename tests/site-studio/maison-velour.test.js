import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { validatePackageManifest, validateSiteDocument } from "../../src/site-studio/schema/validate-site-document.js";
import { MAISON_VELOUR_MANIFEST as MAISON_VELOUR_SCHEMA } from "../../src/site-studio/packages/maison-velour/manifest.js";
import { MAISON_VELOUR_DEFAULT_DOCUMENT } from "../../src/site-studio/packages/maison-velour/default-document.js";
import { MAISON_VELOUR_THEME_PRESETS, resolveMaisonVelourTheme } from "../../src/site-studio/packages/maison-velour/theme-presets.js";

test("Maison Velour manifest and complete starter document validate", () => {
  assert.deepEqual(validatePackageManifest(MAISON_VELOUR_SCHEMA), []);
  assert.deepEqual(validateSiteDocument(MAISON_VELOUR_DEFAULT_DOCUMENT, MAISON_VELOUR_SCHEMA), []);
  assert.equal(MAISON_VELOUR_DEFAULT_DOCUMENT.metadata.theme.preset, "rose");
  assert.equal(Object.keys(MAISON_VELOUR_THEME_PRESETS).length, 5);
  assert.equal(resolveMaisonVelourTheme({ preset: "sage" }).tokens.rose900, MAISON_VELOUR_THEME_PRESETS.sage.tokens.rose900);
  assert.equal(resolveMaisonVelourTheme({ preset: "ocean", overrides: { rose700: "#123456" } }).tokens.rose700, "#123456");
  assert.equal(resolveMaisonVelourTheme({ overrides: { rose700: "red; background:url(javascript:alert(1))" } }).tokens.rose700, MAISON_VELOUR_THEME_PRESETS.rose.tokens.rose700);
});

test("Maison Velour is registered with its renderer and the universal Simple Editing entry", () => {
  const registry = readFileSync("src/site-studio/packages/registry.js", "utf8");
  const renderer = readFileSync("src/site-studio/renderer/MaisonVelourRenderer.jsx", "utf8");
  assert.match(registry, /manifest:\s*MAISON_VELOUR_SCHEMA/);
  assert.match(registry, /MaisonVelourTemplate/);
  assert.match(registry, /Editor:\s*UniversalSimpleTemplateEditor/);
  assert.match(renderer, /await onSubmitEnquiry/);
  assert.match(renderer, /data-av-path=/);
  assert.doesNotMatch(renderer, /dangerouslySetInnerHTML|innerHTML/);
  assert.match(renderer, /resolveMaisonVelourTheme/);
});

test("Maison Velour theme styles are isolated and responsive", () => {
  const css = readFileSync("src/site-studio/packages/maison-velour/maison-velour.css", "utf8");
  assert.match(css, /^\.maison-velour/);
  assert.doesNotMatch(css, /(^|[}])\s*(?::root|html|body|\*)\s*[{,]/);
  assert.match(css, /@media\s*\(max-width:\s*820px\)/);
  assert.match(css, /Cormorant Garamond/);
  assert.match(css, /DM Sans/);
});

test("Maison Velour owner dashboard reads only the current owner's persisted enquiries", () => {
  const workspace = readFileSync("src/site-studio/SiteStudioWorkspace.jsx", "utf8");
  const siteCard = readFileSync("src/site-studio/refresh/StudioSiteCard.jsx", "utf8");
  const manifest = readFileSync("src/site-studio/packages/maison-velour/manifest.js", "utf8");
  assert.ok(workspace.includes("manifest?.ownerDashboard"));
  assert.ok(workspace.includes("ownerDashboard?.messageFields"));
  assert.ok(workspace.includes("filterField.messageLabel"));
  assert.match(workspace, /\.from\("site_enquiries"\)/);
  assert.match(workspace, /\.eq\("owner_user_id", user\.id\)/);
  assert.match(manifest, /Creation type/);
  assert.match(manifest, /Celebration date/);
  assert.match(manifest, /Customer requirements/);
  assert.ok(workspace.includes("dashboardFields.map"));
  assert.match(siteCard, /onOpenEnquiries\(site\)/);
});

test("Maison Velour template palette previews remain a pre-selection gallery feature", () => {
  const workspace = readFileSync("src/site-studio/SiteStudioWorkspace.jsx", "utf8");
  const previewThemes = readFileSync("src/site-studio/packages/template-preview-themes.js", "utf8");
  assert.match(workspace, /screen === "template-preview"/);
  assert.match(workspace, /applyTemplatePreviewPalette\(selectedTemplateId, sourceDocument, previewThemePreset\)/);
  assert.match(previewThemes, /tpl_maison_velour_v1/);
  assert.match(workspace, /createSite\(selectedTemplateId, selectedDocument\)/);
});

test("Maison Velour customer starter does not publish invented business claims or fake reviews", () => {
  const serialized = JSON.stringify(MAISON_VELOUR_DEFAULT_DOCUMENT);
  assert.doesNotMatch(serialized, /example\.com|Defence Colony|Le Cordon Bleu|Chef Mira Kapoor|850\+|4\.9 ★|Rhea & Karan|Divya Nair|Sana Qureshi/);
  const testimonials = MAISON_VELOUR_DEFAULT_DOCUMENT.sections.find((section) => section.type === "testimonials");
  assert.equal(testimonials.enabled, false);
  assert.deepEqual(testimonials.props.items, []);
  const contact = MAISON_VELOUR_DEFAULT_DOCUMENT.sections.find((section) => section.type === "contact_info");
  assert.equal(contact.props.address, "");
  assert.equal(contact.props.phone, "");
  assert.equal(contact.props.email, "");
  assert.equal(contact.props.hours, "");
});

test("Maison Velour renderer keeps mobile navigation and safe enquiry-date validation", () => {
  const renderer = readFileSync("src/site-studio/renderer/MaisonVelourRenderer.jsx", "utf8");
  const css = readFileSync("src/site-studio/packages/maison-velour/maison-velour.css", "utf8");
  assert.match(renderer, /aria-controls="mv-primary-navigation"/);
  assert.match(renderer, /aria-expanded=\{mobileMenuOpen\}/);
  assert.match(css, /\.mv-nav-links\.is-open/);
  assert.match(renderer, /min=\{minimumDate\}/);
  assert.match(renderer, /Please choose today or a future celebration date/);
});

test("Maison Velour image focal positions remain schema-validated design content", () => {
  const sections = MAISON_VELOUR_SCHEMA.sections;
  const itemPosition = sections.find((section) => section.type === "creations").propsSchema.properties.items.items.properties.imagePosition;
  const heroPosition = sections.find((section) => section.type === "hero").propsSchema.properties.imagePosition;
  const aboutPosition = sections.find((section) => section.type === "about").propsSchema.properties.imagePosition;
  assert.deepEqual(itemPosition.enum, ["center", "top", "bottom", "left", "right"]);
  assert.deepEqual(heroPosition.enum, itemPosition.enum);
  assert.deepEqual(aboutPosition.enum, itemPosition.enum);
  const renderer = readFileSync("src/site-studio/renderer/MaisonVelourRenderer.jsx", "utf8");
  assert.match(renderer, /objectPosition: item\.imagePosition \|\| "center"/);
  assert.match(renderer, /objectPosition: hero\.imagePosition \|\| "center"/);
  assert.match(renderer, /objectPosition: about\.imagePosition \|\| "center"/);
});
