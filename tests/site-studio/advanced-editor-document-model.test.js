import test from "node:test";
import assert from "node:assert/strict";
import { ensureAdvancedEditorState, moveSection, reorderSection, updateSectionEditorState, updateElementEditorState, resolveElementEditorState, reorderElementLayers, createElementGroup, renameElementGroup, deleteElementGroup, resolveElementGroups, updateSectionProperty, updateResponsiveSectionStyle, updateElementLayout, resolveElementLayout, hasResponsiveElementOverride, resetResponsiveElementLayout, sanitizeElementLayout } from "../../src/site-studio/advanced-editor/document-model.js";

const fixture = () => ({
  site: { name: "Example" },
  sections: [{ id: "sec_hero", type: "hero", props: { headline: "Hello", style: { tone: "calm" }, cards: [{ id: "one", title: "First" }, { id: "two", title: "Second" }] } }],
  registration: {},
  metadata: { templatePackageId: "tpl_test_v1", keepMe: true }
});

test("advanced editor metadata is initialized without changing package content", () => {
  const original = fixture();
  const result = ensureAdvancedEditorState(original);
  assert.equal(result.sections[0].props.headline, "Hello");
  assert.equal(result.metadata.keepMe, true);
  assert.equal(result.metadata.advancedEditor.schemaVersion, 1);
  assert.equal(result.metadata.advancedEditor.elements.sec_hero.visible, true);
  assert.deepEqual(original.metadata, { templatePackageId: "tpl_test_v1", keepMe: true });
});

test("section property updates preserve unrelated content and metadata", () => {
  const result = updateSectionProperty(fixture(), "sec_hero", "props.headline", "New headline");
  assert.equal(result.sections[0].props.headline, "New headline");
  assert.equal(result.sections[0].props.style.tone, "calm");
  assert.equal(result.metadata.keepMe, true);
  assert.throws(() => updateSectionProperty(result, "sec_hero", "dangerous.path", "x"), /manifest-declared/);
});

test("repeated collection item fields update immutably by numeric path", () => {
  const original = fixture();
  const result = updateSectionProperty(original, "sec_hero", "props.cards.1.title", "Updated second");
  assert.equal(result.sections[0].props.cards[1].title, "Updated second");
  assert.equal(result.sections[0].props.cards[0].title, "First");
  assert.equal(original.sections[0].props.cards[1].title, "Second");
  assert.throws(() => updateSectionProperty(original, "sec_hero", "props.cards.9.title", "Out of range"), /collection item path/);
  assert.throws(() => updateSectionProperty(original, "sec_hero", "props.cards.1.__proto__", "unsafe"), /property path/);
});

test("responsive layout styles are stored per viewport and constrained", () => {
  const base = ensureAdvancedEditorState(fixture());
  const mobile = updateResponsiveSectionStyle(base, "sec_hero", "mobile", { padding: "16px", columns: 1 });
  assert.equal(mobile.metadata.advancedEditor.elements.sec_hero.responsive.mobile.padding, "16px");
  assert.deepEqual(mobile.metadata.advancedEditor.elements.sec_hero.responsive.desktop, {});
  assert.throws(() => updateResponsiveSectionStyle(mobile, "sec_hero", "mobile", { background: "red" }), /Unsupported responsive property/);
  assert.throws(() => updateResponsiveSectionStyle(mobile, "sec_hero", "mobile", { padding: "url(evil)" }), /Unsafe style/);
});


test("section reordering is immutable and respects document boundaries", () => {
  const original = {
    ...fixture(),
    sections: [
      { id: "one", type: "hero", props: {} },
      { id: "two", type: "about", props: {} },
      { id: "three", type: "footer", props: {} }
    ]
  };
  const moved = moveSection(original, "two", "down");
  assert.deepEqual(moved.sections.map((section) => section.id), ["one", "three", "two"]);
  assert.deepEqual(original.sections.map((section) => section.id), ["one", "two", "three"]);
  assert.equal(moveSection(original, "one", "up"), original);
  assert.equal(moveSection(original, "three", "down"), original);
  assert.throws(() => moveSection(original, "missing", "up"), /no longer exists/);
  assert.throws(() => moveSection(original, "one", "sideways"), /up or down/);
});


test("section visibility and locking metadata update without changing template props", () => {
  const original = ensureAdvancedEditorState(fixture());
  const hidden = updateSectionEditorState(original, "sec_hero", { visible: false, locked: true });
  assert.equal(hidden.metadata.advancedEditor.elements.sec_hero.visible, false);
  assert.equal(hidden.metadata.advancedEditor.elements.sec_hero.locked, true);
  assert.equal(hidden.sections[0].props.headline, "Hello");
  assert.equal(original.metadata.advancedEditor.elements.sec_hero.visible, true);
  assert.throws(() => updateSectionEditorState(hidden, "sec_hero", { visible: "no" }), /boolean/);
  assert.throws(() => updateSectionEditorState(hidden, "sec_hero", { order: 9 }), /Unsupported/);
  assert.throws(() => updateSectionEditorState(hidden, "missing", { visible: true }), /no longer exists/);
});

test("responsive layout metadata can be cleared and remains viewport-specific", () => {
  const original = ensureAdvancedEditorState(fixture());
  const mobile = updateResponsiveSectionStyle(original, "sec_hero", "mobile", { padding: 24, columns: 2 });
  const cleared = updateResponsiveSectionStyle(mobile, "sec_hero", "mobile", { padding: "", columns: "" });
  assert.equal(cleared.metadata.advancedEditor.elements.sec_hero.responsive.mobile.padding, "");
  assert.equal(cleared.metadata.advancedEditor.elements.sec_hero.responsive.mobile.columns, "");
  assert.deepEqual(cleared.metadata.advancedEditor.elements.sec_hero.responsive.tablet, {});
  assert.throws(() => updateResponsiveSectionStyle(cleared, "sec_hero", "mobile", { columns: 9 }), /Grid columns must be an integer/);
});


test("layer drag reordering moves a section to the target position immutably", () => {
  const original = { ...fixture(), sections: [
    { id: "one", type: "hero", props: {} },
    { id: "two", type: "about", props: {} },
    { id: "three", type: "footer", props: {} }
  ] };
  const moved = reorderSection(original, "three", "one");
  assert.deepEqual(moved.sections.map((section) => section.id), ["three", "one", "two"]);
  assert.deepEqual(original.sections.map((section) => section.id), ["one", "two", "three"]);
  assert.equal(reorderSection(original, "two", "two"), original);
  assert.throws(() => reorderSection(original, "missing", "one"), /no longer exists/);
});


test("element visibility and locking persist independently per renderer path", () => {
  const original = ensureAdvancedEditorState(fixture());
  const hiddenLocked = updateElementEditorState(original, "sec_hero", "props.headline", { visible: false, locked: true });
  const hiddenState = hiddenLocked.metadata.advancedEditor.elements.sec_hero;
  assert.deepEqual(resolveElementEditorState(hiddenState, "props.headline"), { visible: false, locked: true });
  assert.deepEqual(resolveElementEditorState(hiddenState, "props.cards.@one.title"), { visible: true, locked: false });
  assert.equal(original.metadata.advancedEditor.elements.sec_hero.elementStates, undefined);
  const unlocked = updateElementEditorState(hiddenLocked, "sec_hero", "props.headline", { locked: false });
  assert.deepEqual(resolveElementEditorState(unlocked.metadata.advancedEditor.elements.sec_hero, "props.headline"), { visible: false, locked: false });
  assert.throws(() => updateElementEditorState(original, "sec_hero", "props.headline", { visible: "no" }), /boolean/);
  assert.throws(() => updateElementEditorState(original, "sec_hero", "props.headline", { order: 2 }), /Unsupported/);
  assert.throws(() => updateElementEditorState(original, "missing", "props.headline", { visible: false }), /no longer exists/);
  assert.throws(() => updateElementEditorState(original, "sec_hero", "bad path", { visible: false }), /valid template element path/);
});


test("element layer order persists and survives visibility and lock updates", () => {
  const original = ensureAdvancedEditorState(fixture());
  const ordered = reorderElementLayers(original, "sec_hero", ["props.headline", "props.cards.@one.title", "props.cards.@two.title"]);
  const states = ordered.metadata.advancedEditor.elements.sec_hero.elementStates;
  assert.equal(states["props.headline"].order, 3);
  assert.equal(states["props.cards.@one.title"].order, 2);
  assert.equal(states["props.cards.@two.title"].order, 1);
  const hidden = updateElementEditorState(ordered, "sec_hero", "props.headline", { visible: false, locked: true });
  assert.equal(hidden.metadata.advancedEditor.elements.sec_hero.elementStates["props.headline"].order, 3);
  assert.deepEqual(resolveElementEditorState(hidden.metadata.advancedEditor.elements.sec_hero, "props.headline"), { visible: false, locked: true });
  assert.throws(() => reorderElementLayers(original, "sec_hero", ["props.headline", "props.headline"]), /unique/);
  assert.throws(() => reorderElementLayers(original, "sec_hero", ["bad path"]), /valid template element path/);
  assert.throws(() => reorderElementLayers(original, "sec_hero", ["props.notRegistered"]), /must exist in the selected section/);
  assert.throws(() => reorderElementLayers(original, "missing", ["props.headline"]), /no longer exists/);
  assert.throws(() => reorderElementLayers(original, "sec_hero", "props.headline"), /ordered element path list/);
});


test("named element groups persist, restore selection paths and support rename and delete", () => {
  const original = ensureAdvancedEditorState(fixture());
  const created = createElementGroup(original, "sec_hero", "group_hero_copy", "Hero copy", [
    "props.headline", "props.cards.@one.title"
  ]);
  const groups = resolveElementGroups(created.metadata.advancedEditor.elements.sec_hero);
  assert.deepEqual(groups, [{ id: "group_hero_copy", name: "Hero copy", paths: ["props.headline", "props.cards.@one.title"] }]);
  const renamed = renameElementGroup(created, "sec_hero", "group_hero_copy", "Main hero copy");
  assert.equal(resolveElementGroups(renamed.metadata.advancedEditor.elements.sec_hero)[0].name, "Main hero copy");
  const deleted = deleteElementGroup(renamed, "sec_hero", "group_hero_copy");
  assert.deepEqual(resolveElementGroups(deleted.metadata.advancedEditor.elements.sec_hero), []);
  assert.deepEqual(resolveElementGroups(created.metadata.advancedEditor.elements.sec_hero)[0].paths, ["props.headline", "props.cards.@one.title"]);
  assert.deepEqual(resolveElementGroups(ensureAdvancedEditorState(created).metadata.advancedEditor.elements.sec_hero), groups);
  const twoGroups = createElementGroup(created, "sec_hero", "group_second", "Other group", ["props.headline", "props.cards.@two.title"]);
  assert.throws(() => renameElementGroup(twoGroups, "sec_hero", "group_second", "HERO COPY"), /already exists/);
  assert.throws(() => createElementGroup(original, "sec_hero", "bad id", "Bad", ["props.headline", "props.cards.@one.title"]), /valid element group ID/);
  assert.throws(() => createElementGroup(original, "sec_hero", "group_bad", "x".repeat(49), ["props.headline", "props.cards.@one.title"]), /1 to 48/);
  assert.throws(() => createElementGroup(original, "sec_hero", "group_bad", "Bad", ["props.headline"]), /between 2 and 100/);
  assert.throws(() => createElementGroup(original, "sec_hero", "group_bad", "Bad", ["props.headline", "props.headline"]), /unique/);
  assert.throws(() => createElementGroup(original, "sec_hero", "group_bad", "Bad", ["props.headline", "props.notRegistered"]), /must exist/);
  assert.throws(() => createElementGroup(original, "sec_hero", "group_bad", "Bad", ["props.headline", "props.cards.@missing.title"]), /must exist/);
  assert.throws(() => createElementGroup(created, "sec_hero", "group_other", "hero COPY", ["props.headline", "props.cards.@two.title"]), /already exists/);
  assert.throws(() => renameElementGroup(created, "sec_hero", "group_hero_copy", "   "), /1 to 48/);
  assert.throws(() => deleteElementGroup(created, "sec_hero", "group_missing"), /no longer exists/);
});


test("element layout persists bounded movement, rotation and width immutably", () => {
  const original = ensureAdvancedEditorState(fixture());
  const moved = updateElementLayout(original, "sec_hero", "props.headline", { x: 120, y: -35, rotation: 8, width: 420, height: 180 });
  const layout = moved.metadata.advancedEditor.elements.sec_hero.elementLayouts["props.headline"];
  assert.deepEqual(layout, { x: 120, y: -35, rotation: 8, width: 420, height: 180 });
  assert.equal(original.metadata.advancedEditor.elements.sec_hero.elementLayouts, undefined);
  const resetWidth = updateElementLayout(moved, "sec_hero", "props.headline", { width: 0 });
  assert.equal(resetWidth.metadata.advancedEditor.elements.sec_hero.elementLayouts["props.headline"].width, 0);
  assert.throws(() => updateElementLayout(original, "sec_hero", "props.headline", { x: 2500 }), /2000 pixels/);
  assert.throws(() => updateElementLayout(original, "sec_hero", "props.headline", { rotation: 181 }), /-180 and 180/);
  assert.throws(() => updateElementLayout(original, "sec_hero", "props.headline", { width: 20 }), /40 and 2000/);
  assert.throws(() => updateElementLayout(original, "sec_hero", "props.headline", { height: 10 }), /24 and 2000/);
  assert.throws(() => updateElementLayout(original, "missing", "props.headline", { x: 1 }), /no longer exists/);
  assert.throws(() => updateElementLayout(original, "sec_hero", "bad path", { x: 1 }), /valid template element path/);
});


test("stable collection paths resolve by item ID after reorder", () => {
  const original = fixture();
  const reordered = { ...original, sections: [{ ...original.sections[0], props: { ...original.sections[0].props, cards: [original.sections[0].props.cards[1], original.sections[0].props.cards[0]] } }] };
  const updated = updateSectionProperty(reordered, "sec_hero", "props.cards.@one.title", "Updated first");
  assert.equal(updated.sections[0].props.cards[1].title, "Updated first");
  assert.equal(updated.sections[0].props.cards[0].title, "Second");
  assert.throws(() => updateSectionProperty(reordered, "sec_hero", "props.cards.@missing.title", "No item"), /no longer exists/);
  const duplicateIds = { ...reordered, sections: [{ ...reordered.sections[0], props: { ...reordered.sections[0].props, cards: [{ id: "one", title: "A" }, { id: "one", title: "B" }] } }] };
  assert.throws(() => updateSectionProperty(duplicateIds, "sec_hero", "props.cards.@one.title", "Ambiguous"), /ambiguous/);
});

test("element layout accepts stable collection paths and rejects malformed IDs", () => {
  const original = ensureAdvancedEditorState(fixture());
  const updated = updateElementLayout(original, "sec_hero", "props.cards.@two.title", { x: 12 });
  assert.equal(updated.metadata.advancedEditor.elements.sec_hero.elementLayouts["props.cards.@two.title"].x, 12);
  assert.throws(() => updateElementLayout(original, "sec_hero", "props.cards.@bad!.title", { x: 1 }), /valid template element path/);
});


test("element layouts inherit desktop and isolate tablet and mobile overrides", () => {
  const legacy = {
    ...fixture(),
    metadata: {
      ...fixture().metadata,
      advancedEditor: {
        elements: {
          sec_hero: {
            elementLayouts: { "props.headline": { x: 120, y: 40, width: 500, rotation: 4 } }
          }
        }
      }
    }
  };
  const initialized = ensureAdvancedEditorState(legacy);
  assert.deepEqual(resolveElementLayout(initialized.metadata.advancedEditor.elements.sec_hero, "props.headline", "mobile"), {
    x: 120, y: 40, width: 500, rotation: 4
  });
  const tablet = updateElementLayout(initialized, "sec_hero", "props.headline", { x: 60, width: 360 }, "tablet");
  const mobile = updateElementLayout(tablet, "sec_hero", "props.headline", { y: 12, height: 80 }, "mobile");
  const state = mobile.metadata.advancedEditor.elements.sec_hero;
  assert.deepEqual(state.elementLayouts["props.headline"], { x: 120, y: 40, width: 500, rotation: 4 });
  assert.deepEqual(resolveElementLayout(state, "props.headline", "tablet"), { x: 60, y: 40, width: 360, rotation: 4 });
  assert.deepEqual(resolveElementLayout(state, "props.headline", "mobile"), { x: 120, y: 12, width: 500, rotation: 4, height: 80 });
  assert.equal(hasResponsiveElementOverride(state, "props.headline", "tablet"), true);
  assert.equal(hasResponsiveElementOverride(state, "props.headline", "mobile"), true);
  assert.equal(hasResponsiveElementOverride(state, "props.headline", "desktop"), false);
  assert.throws(() => updateElementLayout(initialized, "sec_hero", "props.headline", { x: 1 }, "wide"), /Unsupported viewport/);
});

test("resetting a responsive element override restores desktop inheritance without deleting base layout", () => {
  const base = updateElementLayout(ensureAdvancedEditorState(fixture()), "sec_hero", "props.headline", { x: 100, width: 420 });
  const mobile = updateElementLayout(base, "sec_hero", "props.headline", { x: 8, width: 300 }, "mobile");
  const reset = resetResponsiveElementLayout(mobile, "sec_hero", "props.headline", "mobile");
  const state = reset.metadata.advancedEditor.elements.sec_hero;
  assert.deepEqual(state.elementLayouts["props.headline"], { x: 100, width: 420 });
  assert.deepEqual(resolveElementLayout(state, "props.headline", "mobile"), { x: 100, width: 420 });
  assert.equal(hasResponsiveElementOverride(state, "props.headline", "mobile"), false);
  assert.throws(() => resetResponsiveElementLayout(mobile, "sec_hero", "props.headline", "desktop"), /Only tablet and mobile/);
});

test("advanced editor initialization preserves existing element layout metadata", () => {
  const existing = {
    ...fixture(),
    metadata: {
      advancedEditor: {
        elements: {
          sec_hero: {
            visible: false,
            locked: true,
            elementLayouts: { "props.headline": { x: 75, y: 22 } },
            responsiveElementLayouts: { tablet: { "props.headline": { width: 310 } } }
          }
        }
      }
    }
  };
  const initialized = ensureAdvancedEditorState(existing);
  const state = initialized.metadata.advancedEditor.elements.sec_hero;
  assert.equal(state.visible, false);
  assert.equal(state.locked, true);
  assert.deepEqual(state.elementLayouts["props.headline"], { x: 75, y: 22 });
  assert.deepEqual(resolveElementLayout(state, "props.headline", "tablet"), { x: 75, y: 22, width: 310 });
});


test("element geometry sanitization clamps legacy values consistently for editor and published rendering", () => {
  assert.deepEqual(sanitizeElementLayout({
    x: 5000,
    y: -5000,
    rotation: 270,
    width: 9000,
    height: -40
  }), {
    x: 2000,
    y: -2000,
    rotation: 180,
    width: 2000,
    height: 0
  });
  assert.deepEqual(sanitizeElementLayout({
    x: Number.NaN,
    y: Number.POSITIVE_INFINITY,
    rotation: "not-a-number",
    width: null
  }), {
    x: 0,
    y: 0,
    rotation: 0,
    width: 0,
    height: 0
  });
});
