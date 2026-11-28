import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const guide = read("../../src/site-studio/editor/SimpleEditorGettingStarted.jsx");
const toolbar = read("../../src/site-studio/editor/SimpleEditorToolbar.jsx");
const styles = read("../../src/site-studio/familiar-flow-editors.css");

test("shared beginner guide gives normal templates the same three simple steps", () => {
  assert.match(guide, /Tap any text, photo or button in the preview/);
  assert.match(guide, /\["Edit", "Change the selected item in the editing panel\."/);
  assert.match(guide, /\["Check", "Your live preview updates as you work\."/);
  assert.match(guide, /No website-building experience needed/);
});

test("imported website guide explains its safe item-by-item workflow", () => {
  assert.match(guide, /Choose an item from the list below/);
  assert.match(guide, /\["Change", "Edit its text, link, image or supported style\."/);
  assert.match(guide, /imported_page|imported/);
});

test("shared toolbar communicates saved, unsaved and saving states accessibly", () => {
  assert.match(toolbar, /role="status" aria-live="polite"/);
  assert.match(toolbar, /data-state=\{statusState\}/);
  assert.match(toolbar, /\/saving\/i/);
  assert.match(toolbar, /\/unsaved\|not saved\|changes to save\/i/);
});

test("beginner guide and save-state treatments remain responsive and touch-friendly", () => {
  assert.match(styles, /\.ss-simple-getting-started__steps\s*\{[^}]*grid-template-columns:\s*repeat\(3/);
  assert.match(styles, /@media\(max-width:900px\)\{\s*\.ss-simple-getting-started__steps\{grid-template-columns:1fr/);
  assert.match(styles, /\.ss-simple-editor-toolbar__status-dot/);
  assert.match(styles, /min-height:44px/);
});
