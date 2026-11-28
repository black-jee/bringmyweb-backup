import test from "node:test";
import assert from "node:assert/strict";
import { SERENE_STUDIO_PACKAGE, SERENE_STUDIO_TOKENS } from "../../src/site-studio/packages/serene-studio/theme.js";

test("Serene Studio package identity is stable", () => {
  assert.equal(SERENE_STUDIO_PACKAGE.id, "tpl_serene_studio_v1");
  assert.equal(SERENE_STUDIO_PACKAGE.version, "1.0.0");
  assert.equal(SERENE_STUDIO_PACKAGE.documentSchemaVersion, 1);
});

test("Serene Studio palette follows the approved light palette", () => {
  assert.equal(SERENE_STUDIO_TOKENS.color.canvas, "#FAF8F5");
  assert.equal(SERENE_STUDIO_TOKENS.color.surface, "#FFFFFF");
  assert.equal(SERENE_STUDIO_TOKENS.color.subtle, "#F3F0FA");
  assert.equal(SERENE_STUDIO_TOKENS.color.primary, "#5B63D3");
  assert.equal(SERENE_STUDIO_TOKENS.color.textPrimary, "#1E1F35");
  assert.equal(SERENE_STUDIO_TOKENS.color.error, "#C83E4D");
});

test("Serene Studio layout tokens remain bounded", () => {
  assert.equal(SERENE_STUDIO_TOKENS.layout.containerMax, "1200px");
  assert.equal(SERENE_STUDIO_TOKENS.layout.mobileBreakpoint, "768px");
  assert.equal(SERENE_STUDIO_TOKENS.radius.large, "24px");
});
