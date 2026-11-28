import test from "node:test";
import assert from "node:assert/strict";
import {
  addSiteSection,
  getSiteSectionManagementState,
  removeSiteSection,
  setSiteSectionVisibility
} from "../../src/site-studio/editor/section-management.js";

const manifest = { sections: [
  { type: "header", required: true },
  { type: "hero", required: true },
  { type: "about", required: false },
  { type: "footer", required: true }
] };
const starter = { sections: [
  { id: "sec_header", type: "header", enabled: true, props: { title: "Brand" } },
  { id: "sec_hero", type: "hero", enabled: true, props: { title: "Welcome" } },
  { id: "sec_about", type: "about", enabled: true, props: { title: "About" } },
  { id: "sec_footer", type: "footer", enabled: true, props: { title: "Footer" } }
] };
const current = [starter.sections[0], starter.sections[1], starter.sections[3]];

test("management state allows adding an absent optional section and protects required sections", () => {
  assert.deepEqual(getSiteSectionManagementState(current, "about", manifest, starter), {
    exists: false, canAdd: true, canRemove: false, canChangeVisibility: false, required: false
  });
  assert.equal(getSiteSectionManagementState(current, "hero", manifest, starter).canAdd, false);
});

test("adding uses starter defaults, creates a fresh section and inserts before footer", () => {
  const added = addSiteSection(current, "about", manifest, starter, "sec_about_new");
  assert.deepEqual(added.map((section) => section.type), ["header", "hero", "about", "footer"]);
  assert.deepEqual(added[2], { ...starter.sections[2], id: "sec_about_new", enabled: true });
  assert.equal(current.length, 3);
  assert.notEqual(added[2].props, starter.sections[2].props);
});

test("adding rejects unknown, duplicate singleton and unsafe identifiers", () => {
  assert.equal(addSiteSection(current, "missing", manifest, starter, "sec_new"), current);
  assert.equal(addSiteSection(current, "hero", manifest, starter, "sec_hero_copy"), current);
  assert.equal(addSiteSection(current, "about", manifest, starter, "Bad ID"), current);
  assert.equal(addSiteSection(current, "about", manifest, starter, "sec_header"), current);
});

test("optional sections can be removed but required sections cannot", () => {
  const withAbout = addSiteSection(current, "about", manifest, starter, "sec_about_new");
  const removed = removeSiteSection(withAbout, "sec_about_new", manifest);
  assert.deepEqual(removed.map((section) => section.type), ["header", "hero", "footer"]);
  assert.equal(removeSiteSection(current, "sec_hero", manifest), current);
  assert.equal(removeSiteSection(current, "unknown", manifest), current);
});

test("optional sections can be hidden or shown immutably but required sections cannot be hidden", () => {
  const withAbout = addSiteSection(current, "about", manifest, starter, "sec_about_new");
  const hidden = setSiteSectionVisibility(withAbout, "sec_about_new", false, manifest);
  assert.equal(hidden[2].enabled, false);
  assert.equal(withAbout[2].enabled, true);
  assert.equal(setSiteSectionVisibility(withAbout, "sec_about_new", true, manifest)[2].enabled, true);
  assert.equal(setSiteSectionVisibility(current, "sec_hero", false, manifest), current);
});

test("malformed inputs fail closed", () => {
  assert.equal(addSiteSection(null, "about", manifest, starter, "sec_about_new"), null);
  assert.equal(removeSiteSection(null, "sec_about_new", manifest), null);
  assert.equal(setSiteSectionVisibility(null, "sec_about_new", false, manifest), null);
});
