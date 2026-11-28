import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  PROFESSIONAL_HISTORY_LIMIT,
  applyProfessionalOperation,
  commitProfessionalSave,
  createProfessionalEditState,
  discardProfessionalEdits,
  createProfessionalSaveSnapshot,
  markProfessionalRevisionConflict,
  redoProfessionalEdit,
  undoProfessionalEdit
} from "../../src/site-studio/professional-editor/editing-contract.js";
import { SERENE_STUDIO_MANIFEST } from "../../src/site-studio/packages/serene-studio/manifest.js";
import { SERENE_STUDIO_DEFAULT_DOCUMENT } from "../../src/site-studio/packages/serene-studio/default-document.js";
import { CANVAS_ZOOM_MAX, CANVAS_ZOOM_MIN, clampCanvasZoom, getCanvasPoint, getNextCanvasZoom, getRelativeCanvasBounds, getUnionCanvasBounds } from "../../src/site-studio/professional-editor/canvas-geometry.js";
import { updateCanvasSelection } from "../../src/site-studio/professional-editor/selection-model.js";
import { validatePackageManifest, validateSiteDocument } from "../../src/site-studio/schema/validate-site-document.js";
import { SOLSTICE_ROASTERY_MANIFEST } from "../../src/site-studio/packages/solstice-roastery/manifest.js";
import { BHAVISHYA_RESIDENCES_MANIFEST } from "../../src/site-studio/packages/bhavishya-residences/manifest.js";
import { MAISON_VELOUR_MANIFEST } from "../../src/site-studio/packages/maison-velour/manifest.js";
import { LUMEN_FOLIO_MANIFEST } from "../../src/site-studio/packages/lumen-folio/manifest.js";
import { VIBE_CARD_MANIFEST } from "../../src/site-studio/packages/vibe-card/manifest.js";
import { validateProfessionalLayout, validateProfessionalLayoutCapability, resolveProfessionalLayout } from "../../src/site-studio/professional-editor/layout-contract.js";
import { createTemplatePackageRegistry } from "../../src/site-studio/packages/template-package-contract.js";
import { PROFESSIONAL_LAYOUT_FIXTURE_PACKAGE } from "./fixtures/professional-layout-package.js";
import { buildProfessionalLayoutCss } from "../../src/site-studio/professional-editor/layout-renderer.js";

const initialState = () => createProfessionalEditState(SERENE_STUDIO_DEFAULT_DOCUMENT, SERENE_STUDIO_MANIFEST, 4);
const section = (document, type) => document.sections.find((item) => item.type === type);

test("Professional Editing accepts a manifest-registered property and marks the document dirty", () => {
  const state = initialState();
  const hero = section(state.document, "hero");
  const next = applyProfessionalOperation(state, SERENE_STUDIO_MANIFEST, {
    type: "set-section-property",
    sectionId: hero.id,
    path: "props.headline",
    value: "A considered new headline."
  });
  assert.equal(section(next.document, "hero").props.headline, "A considered new headline.");
  assert.equal(next.dirty, true);
  assert.equal(state.dirty, false);
});

test("Professional Editing rejects properties not exposed by the registered editor schema", () => {
  const state = initialState();
  const hero = section(state.document, "hero");
  assert.throws(() => applyProfessionalOperation(state, SERENE_STUDIO_MANIFEST, {
    type: "set-section-property",
    sectionId: hero.id,
    path: "props.unregisteredField",
    value: "Not an exposed control"
  }), /explicitly registered/);
});

test("Professional Editing validates values against the full package document schema", () => {
  const state = initialState();
  const hero = section(state.document, "hero");
  assert.throws(() => applyProfessionalOperation(state, SERENE_STUDIO_MANIFEST, {
    type: "set-section-property",
    sectionId: hero.id,
    path: "props.headline",
    value: "tiny"
  }), (error) => Array.isArray(error.issues) && error.issues.some((issue) => issue.code === "too_short"));
});

test("required sections cannot be disabled, while optional sections can be", () => {
  const state = initialState();
  const required = section(state.document, "header");
  const optional = section(state.document, "about");
  assert.throws(() => applyProfessionalOperation(state, SERENE_STUDIO_MANIFEST, {
    type: "set-section-enabled", sectionId: required.id, enabled: false
  }), /required template section/);
  const next = applyProfessionalOperation(state, SERENE_STUDIO_MANIFEST, {
    type: "set-section-enabled", sectionId: optional.id, enabled: false
  });
  assert.equal(section(next.document, "about").enabled, false);
  assert.equal(next.dirty, true);
});

test("undo and redo restore immutable document snapshots and dirty state", () => {
  const state = initialState();
  const hero = section(state.document, "hero");
  const edited = applyProfessionalOperation(state, SERENE_STUDIO_MANIFEST, {
    type: "set-section-property", sectionId: hero.id, path: "props.headline",
    value: "A considered new headline."
  });
  const undone = undoProfessionalEdit(edited);
  assert.equal(undone.dirty, false);
  assert.equal(section(undone.document, "hero").props.headline, hero.props.headline);
  const redone = redoProfessionalEdit(undone);
  assert.equal(redone.dirty, true);
  assert.equal(section(redone.document, "hero").props.headline, "A considered new headline.");
});

test("save snapshots are revision-bound and preserve edits made after the snapshot", () => {
  const state = initialState();
  const hero = section(state.document, "hero");
  const first = applyProfessionalOperation(state, SERENE_STUDIO_MANIFEST, {
    type: "set-section-property", sectionId: hero.id, path: "props.headline",
    value: "First valid headline."
  });
  const snapshot = createProfessionalSaveSnapshot(first);
  const second = applyProfessionalOperation(first, SERENE_STUDIO_MANIFEST, {
    type: "set-section-property", sectionId: hero.id, path: "props.headline",
    value: "Second valid headline."
  });
  const saved = commitProfessionalSave(second, SERENE_STUDIO_MANIFEST, snapshot, { revision: 5 });
  assert.equal(saved.revision, 5);
  assert.equal(section(saved.savedDocument, "hero").props.headline, "First valid headline.");
  assert.equal(section(saved.document, "hero").props.headline, "Second valid headline.");
  assert.equal(saved.dirty, true);
});

test("revision conflicts preserve local work and block another save attempt", () => {
  const state = initialState();
  const hero = section(state.document, "hero");
  const edited = applyProfessionalOperation(state, SERENE_STUDIO_MANIFEST, {
    type: "set-section-property", sectionId: hero.id, path: "props.headline",
    value: "A considered new headline."
  });
  const conflicted = markProfessionalRevisionConflict(edited, new Error("A newer revision exists."));
  assert.equal(conflicted.dirty, true);
  assert.equal(section(conflicted.document, "hero").props.headline, "A considered new headline.");
  assert.throws(() => createProfessionalSaveSnapshot(conflicted), /revision conflict/);
});


test("initial Professional Editing documents must satisfy the strict draft contract", () => {
  assert.throws(() => createProfessionalEditState({
    ...SERENE_STUDIO_DEFAULT_DOCUMENT,
    unexpectedRootProperty: true
  }, SERENE_STUDIO_MANIFEST, 4), (error) =>
    Array.isArray(error.issues) && error.issues.some((issue) => issue.code === "unknown_root_property")
  );
});

test("Professional Editing rejects non-JSON values before they enter history", () => {
  const state = initialState();
  const hero = section(state.document, "hero");
  assert.throws(() => applyProfessionalOperation(state, SERENE_STUDIO_MANIFEST, {
    type: "set-section-property", sectionId: hero.id, path: "props.headline",
    value: undefined
  }), (error) => Array.isArray(error.issues) && error.issues.some((issue) => issue.code === "non_json_value"));
  assert.equal(state.dirty, false);
});

test("save acknowledgement rejects a snapshot that no longer passes the package contract", () => {
  const state = initialState();
  const hero = section(state.document, "hero");
  const edited = applyProfessionalOperation(state, SERENE_STUDIO_MANIFEST, {
    type: "set-section-property", sectionId: hero.id, path: "props.headline",
    value: "A valid headline for this package."
  });
  const snapshot = createProfessionalSaveSnapshot(edited);
  snapshot.document.unexpectedRootProperty = true;
  assert.throws(() => commitProfessionalSave(edited, SERENE_STUDIO_MANIFEST, snapshot, { revision: 5 }),
    (error) => Array.isArray(error.issues) && error.issues.some((issue) => issue.code === "unknown_root_property")
  );
});

test("a no-op operation does not create history or mark the draft dirty", () => {
  const state = initialState();
  const hero = section(state.document, "hero");
  const next = applyProfessionalOperation(state, SERENE_STUDIO_MANIFEST, {
    type: "set-section-property", sectionId: hero.id, path: "props.headline",
    value: hero.props.headline
  });
  assert.equal(next, state);
  assert.equal(next.past.length, 0);
  assert.equal(next.dirty, false);
});

test("undo history remains bounded to the documented limit", () => {
  let state = initialState();
  const hero = section(state.document, "hero");
  for (let index = 0; index < 55; index += 1) {
    state = applyProfessionalOperation(state, SERENE_STUDIO_MANIFEST, {
      type: "set-section-property", sectionId: hero.id, path: "props.headline",
      value: "Headline revision number " + String(index).padStart(2, "0")
    });
  }
  assert.equal(state.past.length, 50);
});


test("accepted collection values are detached from caller-owned objects", () => {
  const state = initialState();
  const header = section(state.document, "header");
  const suppliedItems = [{ id: "nav_custom", title: "Custom link", url: "#sec_about" }];
  const next = applyProfessionalOperation(state, SERENE_STUDIO_MANIFEST, {
    type: "set-section-property", sectionId: header.id, path: "props.navItems",
    value: suppliedItems
  });
  suppliedItems[0].title = "Mutated after the operation";
  assert.equal(section(next.document, "header").props.navItems[0].title, "Custom link");
});


test("save acknowledgement uses the validated document returned by the draft service", () => {
  const state = initialState();
  const hero = section(state.document, "hero");
  const edited = applyProfessionalOperation(state, SERENE_STUDIO_MANIFEST, {
    type: "set-section-property", sectionId: hero.id, path: "props.headline",
    value: "A valid local headline."
  });
  const snapshot = createProfessionalSaveSnapshot(edited);
  const persistedDocument = structuredClone(snapshot.document);
  section(persistedDocument, "hero").props.headline = "A normalized saved headline.";
  const saved = commitProfessionalSave(edited, SERENE_STUDIO_MANIFEST, snapshot, {
    revision: 5, document: persistedDocument
  });
  assert.equal(section(saved.savedDocument, "hero").props.headline, "A normalized saved headline.");
  assert.equal(section(saved.document, "hero").props.headline, "A valid local headline.");
  assert.equal(saved.dirty, true);
});

const professionalWorkspaceSource = readFileSync(new URL("../../src/site-studio/professional-editor/ProfessionalEditorWorkspace.jsx", import.meta.url), "utf8");
const professionalWorkspaceCss = readFileSync(new URL("../../src/site-studio/professional-editor/professional-editor.css", import.meta.url), "utf8");

test("Professional canvas discovers and selects only renderer-registered visible element paths", () => {
  assert.match(professionalWorkspaceSource, /querySelectorAll\('\[data-av-path\^="props\."\]'\)/);
  assert.match(professionalWorkspaceSource, /node\.closest\('\[id\^="sec_"\]'\)/);
  assert.match(professionalWorkspaceSource, /sections\.some\(\(section\) => section\.id === sectionId\)/);
  assert.match(professionalWorkspaceSource, /selectCanvasElement\(sectionId, path, event\)/);
  assert.match(professionalWorkspaceSource, /data-professional-element-selected/);
  assert.match(professionalWorkspaceSource, /selectCanvasElement\(item\.sectionId, item\.path, event\)/);
  assert.match(professionalWorkspaceSource, /if \(selectSection\(section\.id\)\) \{ setSelectedElement\(null\); setSelectedElements\(\[\]\); \}/);
  assert.match(professionalWorkspaceSource, /selectedElement\.path/);
  assert.match(professionalWorkspaceCss, /\[data-professional-element-selected="true"\]/);
  assert.match(professionalWorkspaceCss, /professional-element-layer-group/);
});


test("discard restores the last saved document and clears both history stacks", () => {
  const state = initialState();
  const hero = section(state.document, "hero");
  const edited = applyProfessionalOperation(state, SERENE_STUDIO_MANIFEST, {
    type: "set-section-property", sectionId: hero.id, path: "props.headline",
    value: "A valid unsaved headline."
  });
  const undone = undoProfessionalEdit(edited);
  const redone = redoProfessionalEdit(undone);
  const discarded = discardProfessionalEdits(redone);
  assert.equal(discarded.dirty, false);
  assert.deepEqual(discarded.document, discarded.savedDocument);
  assert.equal(discarded.past.length, 0);
  assert.equal(discarded.future.length, 0);
  assert.equal(section(discarded.document, "hero").props.headline, hero.props.headline);
});

test("discarding after a revision conflict preserves the conflict lock", () => {
  const state = initialState();
  const hero = section(state.document, "hero");
  const edited = applyProfessionalOperation(state, SERENE_STUDIO_MANIFEST, {
    type: "set-section-property", sectionId: hero.id, path: "props.headline",
    value: "A valid unsaved headline."
  });
  const conflicted = markProfessionalRevisionConflict(edited, new Error("A newer revision exists."));
  const discarded = discardProfessionalEdits(conflicted);
  assert.equal(discarded.dirty, false);
  assert.deepEqual(discarded.document, discarded.savedDocument);
  assert.ok(discarded.conflict);
  assert.throws(() => createProfessionalSaveSnapshot(discarded), /revision conflict/);
});


test("canvas element bounds are measured relative to the canvas without mutating document data", () => {
  const bounds = getRelativeCanvasBounds(
    { left: 100, top: 50, width: 820, height: 1200 },
    { left: 132.26, top: 91.74, width: 240.44, height: 64.26 }
  );
  assert.deepEqual(bounds, { x: 32.3, y: 41.7, width: 240.4, height: 64.3 });
});

test("canvas geometry rejects missing, non-finite and zero-sized canvas rectangles", () => {
  assert.equal(getRelativeCanvasBounds(null, { left: 1, top: 1, width: 2, height: 2 }), null);
  assert.equal(getRelativeCanvasBounds({ left: 0, top: 0, width: 0, height: 100 }, { left: 1, top: 1, width: 2, height: 2 }), null);
  assert.equal(getRelativeCanvasBounds({ left: 0, top: 0, width: 100, height: 100 }, { left: NaN, top: 1, width: 2, height: 2 }), null);
  assert.equal(getRelativeCanvasBounds({ left: 0, top: 0, width: 100, height: 100 }, { left: 1, top: 1, width: -1, height: 2 }), null);
});

test("pointer positions convert to canvas-local coordinates and reject invalid dimensions", () => {
  assert.deepEqual(getCanvasPoint(165.26, 87.74, { left: 120, top: 40, width: 390, height: 900 }), { x: 45.3, y: 47.7 });
  assert.equal(getCanvasPoint(10, 10, { left: 0, top: 0, width: 0, height: 50 }), null);
});

test("Professional canvas exposes live read-only bounds without enabling document transforms", () => {
  assert.match(professionalWorkspaceSource, /getRelativeCanvasBounds\(canvas\.getBoundingClientRect\(\), node\.getBoundingClientRect\(\), canvasZoom \/ 100\)/);
  assert.match(professionalWorkspaceSource, /new ResizeObserver\(measure\)/);
  assert.match(professionalWorkspaceSource, /Read-only canvas measurements/);
  assert.doesNotMatch(professionalWorkspaceSource, /type: "set-element-position"/);
  assert.doesNotMatch(professionalWorkspaceSource, /type: "set-element-size"/);
});


test("registered sections can be reordered safely with bounded up/down operations", () => {
  const state = initialState();
  const before = state.document.sections.map((item) => item.id);
  const moved = applyProfessionalOperation(state, SERENE_STUDIO_MANIFEST, {
    type: "move-section", sectionId: before[1], direction: "up"
  });
  assert.deepEqual(moved.document.sections.map((item) => item.id), [before[1], before[0], ...before.slice(2)]);
  assert.equal(moved.dirty, true);
  assert.equal(moved.past.length, 1);
  const restored = undoProfessionalEdit(moved);
  assert.deepEqual(restored.document.sections.map((item) => item.id), before);
  const movedDown = applyProfessionalOperation(restored, SERENE_STUDIO_MANIFEST, {
    type: "move-section", sectionId: before[0], direction: "down"
  });
  assert.deepEqual(movedDown.document.sections.map((item) => item.id), [before[1], before[0], ...before.slice(2)]);
});

test("section reordering rejects invalid directions and unknown operation fields", () => {
  const state = initialState();
  const sectionId = state.document.sections[0].id;
  assert.throws(() => applyProfessionalOperation(state, SERENE_STUDIO_MANIFEST, {
    type: "move-section", sectionId, direction: "left"
  }), /direction must be up or down/);
  assert.throws(() => applyProfessionalOperation(state, SERENE_STUDIO_MANIFEST, {
    type: "move-section", sectionId, direction: "down", style: "position:absolute"
  }), /Unsupported operation fields/);
});

test("section reordering at document boundaries is a no-op", () => {
  const state = initialState();
  const firstId = state.document.sections[0].id;
  const lastId = state.document.sections.at(-1).id;
  assert.equal(applyProfessionalOperation(state, SERENE_STUDIO_MANIFEST, {
    type: "move-section", sectionId: firstId, direction: "up"
  }), state);
  assert.equal(applyProfessionalOperation(state, SERENE_STUDIO_MANIFEST, {
    type: "move-section", sectionId: lastId, direction: "down"
  }), state);
});


test("all six design templates declare the same universal Professional Editing capability set", () => {
  const expected = {
    contractVersion: 1,
    capabilities: {
      sectionOrdering: true,
      sectionVisibility: true,
      elementSelection: true,
      elementGeometry: "read-only"
    }
  };
  const manifests = [
    SERENE_STUDIO_MANIFEST,
    SOLSTICE_ROASTERY_MANIFEST,
    BHAVISHYA_RESIDENCES_MANIFEST,
    MAISON_VELOUR_MANIFEST,
    LUMEN_FOLIO_MANIFEST,
    VIBE_CARD_MANIFEST
  ];
  for (const manifest of manifests) {
    assert.deepEqual(validatePackageManifest(manifest), []);
    assert.deepEqual(manifest.professionalEditing, expected, manifest.packageId);
  }
});

test("Professional Editing capability validation rejects unknown and premature geometry capabilities", () => {
  const unsupported = {
    ...SERENE_STUDIO_MANIFEST,
    professionalEditing: {
      ...SERENE_STUDIO_MANIFEST.professionalEditing,
      capabilities: {
        ...SERENE_STUDIO_MANIFEST.professionalEditing.capabilities,
        elementGeometry: "draggable-resizable"
      }
    }
  };
  assert.ok(validatePackageManifest(unsupported).some((issue) => issue.code === "unsupported_professional_editing_capability"));
  const unknown = {
    ...SERENE_STUDIO_MANIFEST,
    professionalEditing: {
      ...SERENE_STUDIO_MANIFEST.professionalEditing,
      capabilities: { ...SERENE_STUDIO_MANIFEST.professionalEditing.capabilities, arbitraryCss: true }
    }
  };
  assert.ok(validatePackageManifest(unknown).some((issue) => issue.code === "unknown_professional_editing_capability"));
});


test("initial state clones caller input and keeps live and saved documents independent", () => {
  const input = structuredClone(SERENE_STUDIO_DEFAULT_DOCUMENT);
  const state = createProfessionalEditState(input, SERENE_STUDIO_MANIFEST);
  assert.equal(state.revision, 1);
  assert.equal(state.dirty, false);
  assert.equal(state.conflict, null);
  assert.deepEqual(state.past, []);
  assert.deepEqual(state.future, []);
  assert.notEqual(state.document, input);
  assert.notEqual(state.savedDocument, input);
  assert.notEqual(state.document, state.savedDocument);
  input.sections[0].props.brandName = "Caller mutation";
  assert.notEqual(section(state.document, "header").props.brandName, "Caller mutation");
  section(state.document, "header").props.brandName = "Live mutation";
  assert.notEqual(section(state.savedDocument, "header").props.brandName, "Live mutation");
});

test("initial state rejects invalid revisions and malformed documents", () => {
  for (const revision of [0, -1, 1.5, NaN, Infinity, -Infinity, "4", null, {}, []]) {
    assert.throws(() => createProfessionalEditState(SERENE_STUDIO_DEFAULT_DOCUMENT, SERENE_STUDIO_MANIFEST, revision), {
      name: "TypeError", message: "A positive saved draft revision is required."
    });
  }
  for (const document of [null, { sections: "not-an-array" }]) {
    assert.throws(() => createProfessionalEditState(document, SERENE_STUDIO_MANIFEST), /registered template schema and JSON draft contract/);
  }
});

test("operation payload validation rejects missing sections and unexpected keys", () => {
  const state = initialState();
  const hero = section(state.document, "hero");
  for (const operation of [
    { type: "set-section-property", sectionId: "missing_section", path: "props.headline", value: "A valid headline." },
    { type: "move-section", sectionId: "missing_section", direction: "up" },
    { type: "set-section-enabled", sectionId: "missing_section", enabled: false }
  ]) {
    assert.throws(() => applyProfessionalOperation(state, SERENE_STUDIO_MANIFEST, operation), /selected section no longer exists/);
  }
  assert.throws(() => applyProfessionalOperation(state, SERENE_STUDIO_MANIFEST, {
    type: "set-section-property", sectionId: hero.id, path: "props.headline", value: "A valid headline.", unexpected: true
  }), /Unsupported operation fields/);
  assert.throws(() => applyProfessionalOperation(state, SERENE_STUDIO_MANIFEST, {
    type: "set-section-enabled", sectionId: hero.id, enabled: true, unexpected: true
  }), /Unsupported operation fields/);
  assert.throws(() => applyProfessionalOperation(state, SERENE_STUDIO_MANIFEST, {
    type: "move-section", sectionId: hero.id, direction: "down", unexpected: true
  }), /Unsupported operation fields/);
});

test("operation dispatcher rejects non-object and unknown operations", () => {
  const state = initialState();
  for (const operation of [null, undefined, "move-section", 7, []]) {
    assert.throws(() => applyProfessionalOperation(state, SERENE_STUDIO_MANIFEST, operation), {
      name: "TypeError", message: "A Professional Editing operation is required."
    });
  }
  assert.throws(() => applyProfessionalOperation(state, SERENE_STUDIO_MANIFEST, { type: "remove-everything" }), {
    name: "TypeError", message: "Unsupported Professional Editing operation."
  });
});

test("enabling an already-enabled required section is a no-op", () => {
  const state = initialState();
  const required = section(state.document, "header");
  assert.equal(required.enabled, true);
  const unchanged = applyProfessionalOperation(state, SERENE_STUDIO_MANIFEST, {
    type: "set-section-enabled", sectionId: required.id, enabled: true
  });
  assert.equal(unchanged, state);
  assert.equal(unchanged.past.length, 0);
  assert.equal(unchanged.dirty, false);
});

test("optional section can be disabled and re-enabled to return to clean state", () => {
  const state = initialState();
  const optional = section(state.document, "about");
  const hidden = applyProfessionalOperation(state, SERENE_STUDIO_MANIFEST, {
    type: "set-section-enabled", sectionId: optional.id, enabled: false
  });
  assert.equal(section(hidden.document, "about").enabled, false);
  assert.equal(hidden.dirty, true);
  const restored = applyProfessionalOperation(hidden, SERENE_STUDIO_MANIFEST, {
    type: "set-section-enabled", sectionId: optional.id, enabled: true
  });
  assert.equal(restored.dirty, false);
});

test("section ordering works in both directions and boundary moves remain no-ops", () => {
  const state = initialState();
  const ids = state.document.sections.map((item) => item.id);
  const down = applyProfessionalOperation(state, SERENE_STUDIO_MANIFEST, {
    type: "move-section", sectionId: ids[0], direction: "down"
  });
  assert.deepEqual(down.document.sections.slice(0, 2).map((item) => item.id), [ids[1], ids[0]]);
  const up = applyProfessionalOperation(down, SERENE_STUDIO_MANIFEST, {
    type: "move-section", sectionId: ids[0], direction: "up"
  });
  assert.deepEqual(up.document, state.document);
  assert.equal(up.dirty, false);
  assert.equal(applyProfessionalOperation(state, SERENE_STUDIO_MANIFEST, {
    type: "move-section", sectionId: ids[0], direction: "up"
  }), state);
  assert.equal(applyProfessionalOperation(state, SERENE_STUDIO_MANIFEST, {
    type: "move-section", sectionId: ids.at(-1), direction: "down"
  }), state);
  assert.throws(() => applyProfessionalOperation(state, SERENE_STUDIO_MANIFEST, {
    type: "move-section", sectionId: ids[0], direction: "left"
  }), /direction must be up or down/);
});

test("undo and redo reject states missing the required document pair and reject conflicts", () => {
  for (const invalid of [null, undefined, {}, { document: {} }, { savedDocument: {} }]) {
    assert.throws(() => undoProfessionalEdit(invalid), {
      name: "TypeError", message: "A Professional Editing document state is required."
    });
    assert.throws(() => redoProfessionalEdit(invalid), {
      name: "TypeError", message: "A Professional Editing document state is required."
    });
  }
  const conflicted = markProfessionalRevisionConflict(initialState(), new Error("Concurrent revision"));
  assert.throws(() => undoProfessionalEdit(conflicted), /revision conflict/);
  assert.throws(() => redoProfessionalEdit(conflicted), /revision conflict/);
});

test("undo history uses the exported history limit and bounds the future stack", () => {
  assert.equal(PROFESSIONAL_HISTORY_LIMIT, 50);
  let state = initialState();
  const hero = section(state.document, "hero");
  for (let index = 0; index < PROFESSIONAL_HISTORY_LIMIT + 10; index += 1) {
    state = applyProfessionalOperation(state, SERENE_STUDIO_MANIFEST, {
      type: "set-section-property", sectionId: hero.id, path: "props.headline",
      value: "History revision " + String(index).padStart(2, "0")
    });
  }
  assert.equal(state.past.length, PROFESSIONAL_HISTORY_LIMIT);
  for (let index = 0; index < PROFESSIONAL_HISTORY_LIMIT; index += 1) state = undoProfessionalEdit(state);
  assert.equal(state.past.length, 0);
  assert.equal(state.future.length, PROFESSIONAL_HISTORY_LIMIT);
});

test("save lifecycle rejects stale snapshots and non-consecutive service revisions", () => {
  const state = initialState();
  const hero = section(state.document, "hero");
  const edited = applyProfessionalOperation(state, SERENE_STUDIO_MANIFEST, {
    type: "set-section-property", sectionId: hero.id, path: "props.headline",
    value: "A valid saved headline."
  });
  const snapshot = createProfessionalSaveSnapshot(edited);
  assert.throws(() => commitProfessionalSave(edited, SERENE_STUDIO_MANIFEST, null, { revision: 5 }), /snapshot does not match/);
  assert.throws(() => commitProfessionalSave(edited, SERENE_STUDIO_MANIFEST, {
    revision: 3, document: edited.document
  }, { revision: 4 }), /snapshot does not match/);
  for (const result of [null, undefined, {}, { revision: 4 }, { revision: 6 }]) {
    assert.throws(() => commitProfessionalSave(edited, SERENE_STUDIO_MANIFEST, snapshot, result), /next consecutive revision/);
  }
});

test("conflicted state blocks edits, save snapshots, and save commits", () => {
  const state = initialState();
  const hero = section(state.document, "hero");
  const edited = applyProfessionalOperation(state, SERENE_STUDIO_MANIFEST, {
    type: "set-section-property", sectionId: hero.id, path: "props.headline",
    value: "A valid local headline."
  });
  const snapshot = createProfessionalSaveSnapshot(edited);
  const conflicted = markProfessionalRevisionConflict(edited, new Error("Remote update"));
  assert.throws(() => applyProfessionalOperation(conflicted, SERENE_STUDIO_MANIFEST, {
    type: "move-section", sectionId: hero.id, direction: "down"
  }), /revision conflict/);
  assert.throws(() => createProfessionalSaveSnapshot(conflicted), /revision conflict/);
  assert.throws(() => commitProfessionalSave(conflicted, SERENE_STUDIO_MANIFEST, snapshot, { revision: 5 }), /revision conflict/);
});

test("canvas helpers reject invalid element dimensions and pointer coordinates", () => {
  const canvas = { left: 0, top: 0, width: 500, height: 400 };
  for (const element of [
    null, undefined, {}, { left: 1, top: 1, width: -1, height: 20 },
    { left: 1, top: 1, width: 20, height: -1 }, { left: Infinity, top: 1, width: 20, height: 20 }
  ]) assert.equal(getRelativeCanvasBounds(canvas, element), null);
  for (const [x, y] of [[NaN, 1], [1, Infinity], [-Infinity, 1], ["20", 1], [1, null]]) {
    assert.equal(getCanvasPoint(x, y, canvas), null);
  }
});


test("canvas zoom clamps to safe limits and uses predictable keyboard/button steps", () => {
  assert.equal(clampCanvasZoom(25), CANVAS_ZOOM_MIN);
  assert.equal(clampCanvasZoom(175), CANVAS_ZOOM_MAX);
  assert.equal(clampCanvasZoom(Number.NaN), 100);
  assert.equal(getNextCanvasZoom(100, 1), 110);
  assert.equal(getNextCanvasZoom(100, -1), 90);
  assert.equal(getNextCanvasZoom(145, 1), CANVAS_ZOOM_MAX);
  assert.equal(getNextCanvasZoom(45, -1), CANVAS_ZOOM_MIN);
  assert.equal(getNextCanvasZoom(100, 0), 100);
});

test("canvas geometry converts scaled browser rectangles back to document CSS pixels", () => {
  const canvas = { left: 100, top: 80, width: 600, height: 400 };
  const element = { left: 150, top: 130, width: 200, height: 60 };
  assert.deepEqual(getRelativeCanvasBounds(canvas, element, 0.5), {
    x: 100, y: 100, width: 400, height: 120
  });
  assert.deepEqual(getCanvasPoint(150, 180, canvas, 0.5), { x: 100, y: 200 });
  assert.equal(getRelativeCanvasBounds(canvas, element, 0), null);
  assert.equal(getCanvasPoint(150, 180, canvas, Number.NaN), null);
});

test("Professional canvas exposes non-mutating zoom, pan and selection navigation", () => {
  assert.match(professionalWorkspaceSource, /zoom: canvasZoom \/ 100/);
  assert.match(professionalWorkspaceSource, /getRelativeCanvasBounds\(canvas\.getBoundingClientRect\(\), node\.getBoundingClientRect\(\), canvasZoom \/ 100\)/);
  assert.match(professionalWorkspaceSource, /onPointerDown=\{beginCanvasPan\}/);
  assert.match(professionalWorkspaceSource, /onPointerMove=\{moveCanvasPan\}/);
  assert.match(professionalWorkspaceSource, /Space and drag to pan/);
  assert.match(professionalWorkspaceSource, /professional-selection-frame/);
  assert.match(professionalWorkspaceSource, /fitCanvasToWidth/);
  assert.doesNotMatch(professionalWorkspaceSource, /type: "set-element-position"/);
  assert.doesNotMatch(professionalWorkspaceSource, /type: "set-element-size"/);
});


test("multi-selection bounds enclose all valid selected element rectangles", () => {
  assert.deepEqual(getUnionCanvasBounds([
    { x: 20, y: 30, width: 100, height: 40 },
    { x: 160, y: 10, width: 50, height: 90 },
    { x: 5, y: 80, width: 10, height: 10 }
  ]), { x: 5, y: 10, width: 205, height: 90 });
  assert.equal(getUnionCanvasBounds([]), null);
  assert.equal(getUnionCanvasBounds([null, { x: NaN, y: 0, width: 1, height: 1 }]), null);
});

test("Professional Editor multi-select is limited to renderer-registered paths and never mutates geometry", () => {
  assert.match(professionalWorkspaceSource, /event\?\.shiftKey \|\| event\?\.ctrlKey \|\| event\?\.metaKey/);
  assert.match(professionalWorkspaceSource, /setSelectedElements\(nextSelection\)/);
  assert.match(professionalWorkspaceSource, /getUnionCanvasBounds\(bounds\)/);
  assert.match(professionalWorkspaceSource, /Combined selection bounds/);
  assert.doesNotMatch(professionalWorkspaceSource, /type: "set-element-position"/);
  assert.doesNotMatch(professionalWorkspaceSource, /type: "set-element-size"/);
});


test("Professional canvas grid is a visual-only overlay with an accessible toggle", () => {
  assert.match(professionalWorkspaceSource, /aria-label="Toggle canvas grid"/);
  assert.match(professionalWorkspaceSource, /aria-pressed=\{showGrid\}/);
  assert.match(professionalWorkspaceSource, /professional-canvas-grid-overlay/);
  assert.match(professionalWorkspaceCss, /professional-canvas-grid-overlay\{[^}]*pointer-events:none/s);
});


test("Professional canvas center guides are an optional visual-only overlay", () => {
  assert.match(professionalWorkspaceSource, /aria-label="Toggle center alignment guides"/);
  assert.match(professionalWorkspaceSource, /aria-pressed=\{showCenterGuides\}/);
  assert.match(professionalWorkspaceSource, /professional-canvas-center-guides/);
  assert.match(professionalWorkspaceCss, /professional-canvas-center-guides\{[^}]*pointer-events:none/s);
  assert.match(professionalWorkspaceCss, /professional-canvas-center-guides span:first-child/);
  assert.match(professionalWorkspaceCss, /professional-canvas-center-guides span:last-child/);
});

test("Escape clears the Professional canvas selection without changing the document", () => {
  assert.match(professionalWorkspaceSource, /event\.key === "Escape" && !isEditable/);
  assert.match(professionalWorkspaceSource, /setSelectedElement\(null\);\s*setSelectedElements\(\[\]\);/);
  assert.doesNotMatch(professionalWorkspaceSource, /event\.key === "Escape"[\s\S]{0,180}applyOperation/);
});

test("selection model adds, toggles and clears registered paths without crossing sections", () => {
  const heroTitle = { sectionId: "sec_hero", path: "props.title" };
  const heroSubtitle = { sectionId: "sec_hero", path: "props.subtitle" };
  const footerText = { sectionId: "sec_footer", path: "props.text" };
  assert.deepEqual(updateCanvasSelection([], heroTitle, false), [heroTitle]);
  assert.deepEqual(updateCanvasSelection([heroTitle], heroSubtitle, true), [heroTitle, heroSubtitle]);
  assert.deepEqual(updateCanvasSelection([heroTitle, heroSubtitle], heroTitle, true), [heroSubtitle]);
  assert.deepEqual(updateCanvasSelection([heroTitle], footerText, true), [footerText]);
  assert.deepEqual(updateCanvasSelection([heroTitle], footerText, false), [footerText]);
  assert.deepEqual(updateCanvasSelection([heroTitle], { sectionId: "sec_hero", path: "style.background" }, true), []);
  assert.deepEqual(updateCanvasSelection([heroTitle], null, true), []);
});


test("mobile Professional canvas navigation controls retain usable touch targets", () => {
  assert.match(professionalWorkspaceCss, /@media\(max-width:620px\)[\s\S]*?\.professional-canvas-navigation button\s*\{width:28px;height:28px\}/);
});



const layoutFixtureCapability = {
  contractVersion: 1,
  flowTypes: ["stack", "row", "grid"],
  widths: ["content", "wide", "full"],
  alignments: ["start", "center", "end", "stretch"],
  gaps: ["compact", "comfortable", "spacious"],
  columns: { min: 1, max: 4 },
  elementTargets: ["props.headline", "props.subheadline"],
  breakpoints: ["tablet", "mobile"],
  responsiveFields: ["flow", "elements"]
};

test("isolated layout contract accepts only package-approved flow values and returns a detached value", () => {
  const layout = {
    contractVersion: 1,
    flow: { type: "stack", width: "wide", alignment: "center", gap: "comfortable", columns: 2 },
    elements: { "props.headline": { width: "full", alignment: "start" } },
    responsive: { mobile: { flow: { columns: 1 }, elements: { "props.headline": { width: "content" } } } }
  };
  const result = validateProfessionalLayout(layout, layoutFixtureCapability);
  assert.equal(result.ok, true);
  assert.deepEqual(result.issues, []);
  assert.deepEqual(result.layout, layout);
  assert.notEqual(result.layout, layout);
  assert.notEqual(result.layout.flow, layout.flow);
});

test("isolated layout contract rejects unknown keys, unsafe values and unregistered targets", () => {
  const result = validateProfessionalLayout({
    contractVersion: 1,
    flow: { type: "absolute", style: "position:absolute", width: "100vw", columns: 8 },
    elements: { "props.notRegistered": { width: "full" }, "style.background": { color: "red" } },
    responsive: { desktop: { flow: { gap: "comfortable" } }, mobile: { css: "@media" } },
    html: "<section>"
  }, layoutFixtureCapability);
  assert.equal(result.ok, false);
  const codes = result.issues.map((item) => item.code);
  assert.ok(codes.includes("unknown_layout_key"));
  assert.ok(codes.includes("flow_type_not_allowed"));
  assert.ok(codes.includes("width_not_allowed"));
  assert.ok(codes.includes("columns_out_of_range"));
  assert.ok(codes.includes("unregistered_layout_target"));
  assert.ok(codes.includes("malformed_layout_target"));
  assert.ok(codes.includes("breakpoint_not_allowed"));
  assert.ok(codes.includes("responsive_field_not_allowed"));
});

test("isolated layout contract rejects unsupported versions and missing package capabilities", () => {
  assert.ok(validateProfessionalLayout({ contractVersion: 2 }, layoutFixtureCapability).issues
    .some((item) => item.code === "unsupported_layout_version"));
  assert.ok(validateProfessionalLayout({ contractVersion: 1 }, null).issues
    .some((item) => item.code === "layout_capability_required"));
});

test("isolated layout contract does not mutate caller-owned input when rejecting invalid values", () => {
  const input = { contractVersion: 1, flow: { columns: 9 } };
  const before = structuredClone(input);
  const result = validateProfessionalLayout(input, layoutFixtureCapability);
  assert.equal(result.ok, false);
  assert.deepEqual(input, before);
});


test("isolated layout validator rejects non-plain objects, symbol keys and prototype-sensitive targets", () => {
  const symbolLayout = { contractVersion: 1, flow: { type: "stack" } };
  symbolLayout[Symbol("hidden")] = "not JSON";
  const symbolResult = validateProfessionalLayout(symbolLayout, layoutFixtureCapability);
  assert.equal(symbolResult.ok, false);
  assert.ok(symbolResult.issues.some((item) => item.code === "layout_object_required"));

  const dateResult = validateProfessionalLayout({ contractVersion: 1, flow: new Date() }, layoutFixtureCapability);
  assert.equal(dateResult.ok, false);
  assert.ok(dateResult.issues.some((item) => item.code === "layout_object_required"));

  const hostileTarget = JSON.parse('{"contractVersion":1,"elements":{"props.headline.__proto__":{"width":"full"}}}');
  const targetResult = validateProfessionalLayout(hostileTarget, {
    ...layoutFixtureCapability,
    elementTargets: ["props.headline.__proto__"]
  });
  assert.equal(targetResult.ok, false);
  assert.ok(targetResult.issues.some((item) => item.code === "malformed_layout_target"));
});


test("layout capability contract accepts a detached, strictly allowlisted declaration", () => {
  const source = structuredClone(layoutFixtureCapability);
  const result = validateProfessionalLayoutCapability(source);
  assert.equal(result.ok, true);
  assert.deepEqual(result.issues, []);
  assert.deepEqual(result.capability, source);
  assert.notEqual(result.capability, source);
  assert.notEqual(result.capability.columns, source.columns);
  assert.notEqual(result.capability.elementTargets, source.elementTargets);
});

test("layout capability contract rejects unknown keys, values, duplicates and invalid column limits", () => {
  const invalidDeclarations = [
    { ...layoutFixtureCapability, arbitraryCss: true },
    { ...layoutFixtureCapability, flowTypes: ["stack", "absolute"] },
    { ...layoutFixtureCapability, widths: ["100vw"] },
    { ...layoutFixtureCapability, alignments: ["space-between"] },
    { ...layoutFixtureCapability, gaps: ["12px"] },
    { ...layoutFixtureCapability, columns: { min: 0, max: 8 } },
    { ...layoutFixtureCapability, columns: { min: 3, max: 2 } },
    { ...layoutFixtureCapability, breakpoints: ["desktop"] },
    { ...layoutFixtureCapability, responsiveFields: ["css"] },
    { ...layoutFixtureCapability, elementTargets: ["props.headline", "props.headline"] },
    { ...layoutFixtureCapability, elementTargets: ["props.headline.__proto__"] },
    { ...layoutFixtureCapability, contractVersion: 2 }
  ];
  for (const declaration of invalidDeclarations) assert.equal(validateProfessionalLayoutCapability(declaration).ok, false);
});

test("layout capability contract rejects non-plain, accessor-backed and symbol-keyed declarations", () => {
  const symbolDeclaration = { ...layoutFixtureCapability, [Symbol("hidden")]: true };
  assert.equal(validateProfessionalLayoutCapability(symbolDeclaration).ok, false);
  assert.equal(validateProfessionalLayoutCapability(new Date()).ok, false);
  const accessorDeclaration = { ...layoutFixtureCapability };
  Object.defineProperty(accessorDeclaration, "widths", { enumerable: true, get() { return ["full"]; } });
  assert.equal(validateProfessionalLayoutCapability(accessorDeclaration).ok, false);
});

test("layout validation rejects malformed capability declarations before normalizing layout", () => {
  const invalidCapability = { ...layoutFixtureCapability, columns: { min: 4, max: 2 } };
  const result = validateProfessionalLayout({ contractVersion: 1, flow: { type: "stack" } }, invalidCapability);
  assert.equal(result.ok, false);
  assert.equal(result.layout, null);
  assert.ok(result.issues.some((item) => item.code === "invalid_layout_column_limits"));
});

test("layout capability validation is deterministic and does not mutate caller data", () => {
  const capability = structuredClone(layoutFixtureCapability);
  const before = structuredClone(capability);
  const first = validateProfessionalLayoutCapability(capability);
  const second = validateProfessionalLayoutCapability(capability);
  assert.deepEqual(first, second);
  assert.deepEqual(capability, before);
});

test("responsive layout rejects accessor-backed objects and preserves detached nested values", () => {
  const responsive = { flow: { columns: 1 }, elements: { "props.headline": { width: "content" } } };
  const result = validateProfessionalLayout({ contractVersion: 1, responsive: { mobile: responsive } }, layoutFixtureCapability);
  assert.equal(result.ok, true);
  assert.notEqual(result.layout.responsive.mobile, responsive);
  assert.notEqual(result.layout.responsive.mobile.flow, responsive.flow);
  const accessor = {};
  Object.defineProperty(accessor, "flow", { enumerable: true, get() { return { columns: 1 }; } });
  assert.equal(validateProfessionalLayout({ contractVersion: 1, responsive: { mobile: accessor } }, layoutFixtureCapability).ok, false);
});


test("test-only package registers an opt-in layout capability while installed packages remain unchanged", () => {
  const registry = createTemplatePackageRegistry([PROFESSIONAL_LAYOUT_FIXTURE_PACKAGE]);
  const registered = registry.get(PROFESSIONAL_LAYOUT_FIXTURE_PACKAGE.manifest.packageId);
  assert.ok(registered);
  assert.equal(registered.manifest.professionalEditing.layout.contractVersion, 1);
  assert.equal(validatePackageManifest(SERENE_STUDIO_MANIFEST).length, 0);
  assert.equal(validatePackageManifest(SOLSTICE_ROASTERY_MANIFEST).length, 0);
  assert.equal(Object.hasOwn(SERENE_STUDIO_MANIFEST.professionalEditing, "layout"), false);
  assert.equal(Object.hasOwn(SOLSTICE_ROASTERY_MANIFEST.professionalEditing, "layout"), false);
  assert.equal(SERENE_STUDIO_DEFAULT_DOCUMENT.sections.some((item) => Object.hasOwn(item, "layout")), false);
});

test("packages without layout capability cannot validate layout edits", () => {
  const result = validateProfessionalLayout(
    { contractVersion: 1, flow: { type: "stack" } },
    SERENE_STUDIO_MANIFEST.professionalEditing.layout
  );
  assert.equal(result.ok, false);
  assert.ok(result.issues.some((item) => item.code === "layout_capability_required"));
  assert.equal(validatePackageManifest(SERENE_STUDIO_MANIFEST).length, 0);
});

test("manifest validation rejects malformed opt-in layout capability declarations", () => {
  const manifest = {
    ...PROFESSIONAL_LAYOUT_FIXTURE_PACKAGE.manifest,
    professionalEditing: {
      ...PROFESSIONAL_LAYOUT_FIXTURE_PACKAGE.manifest.professionalEditing,
      layout: { ...layoutFixtureCapability, widths: ["calc(100% - 2px)"] }
    }
  };
  const issues = validatePackageManifest(manifest);
  assert.ok(issues.some((item) => item.path === "$manifest.professionalEditing.layout.widths[0]"));
});

test("responsive layout resolution inherits tablet values into mobile before mobile overrides", () => {
  const layout = {
    contractVersion: 1,
    flow: { type: "stack", width: "wide", columns: 2 },
    elements: { "props.headline": { width: "full", alignment: "start" } },
    responsive: {
      tablet: { flow: { columns: 3 }, elements: { "props.headline": { alignment: "center" } } },
      mobile: { flow: { columns: 1 }, elements: { "props.headline": { width: "content" } } }
    }
  };
  const desktop = resolveProfessionalLayout(layout, layoutFixtureCapability, "desktop");
  const tablet = resolveProfessionalLayout(layout, layoutFixtureCapability, "tablet");
  const mobile = resolveProfessionalLayout(layout, layoutFixtureCapability, "mobile");
  assert.deepEqual(desktop.layout.flow, { type: "stack", width: "wide", columns: 2 });
  assert.deepEqual(tablet.layout.flow, { type: "stack", width: "wide", columns: 3 });
  assert.deepEqual(mobile.layout.flow, { type: "stack", width: "wide", columns: 1 });
  assert.deepEqual(mobile.layout.elements["props.headline"], { width: "content", alignment: "center" });
  assert.equal(Object.hasOwn(mobile.layout, "responsive"), false);
  assert.deepEqual(layout.flow, { type: "stack", width: "wide", columns: 2 });
});

test("responsive layout resolution rejects unsupported preview breakpoints", () => {
  const result = resolveProfessionalLayout({ contractVersion: 1 }, layoutFixtureCapability, "wide-screen");
  assert.equal(result.ok, false);
  assert.ok(result.issues.some((item) => item.code === "unsupported_layout_breakpoint"));
});


test("layout capability arrays reject sparse, accessor-backed, hidden and exotic-prototype entries", () => {
  const sparse = ["stack", , "grid"];
  const accessor = ["stack", "grid"];
  Object.defineProperty(accessor, "1", { enumerable: true, get() { return "grid"; } });
  const hidden = ["stack", "grid"];
  Object.defineProperty(hidden, "1", { enumerable: false, value: "grid" });
  const exotic = ["stack", "grid"];
  Object.setPrototypeOf(exotic, Object.create(Array.prototype));
  for (const flowTypes of [sparse, accessor, hidden, exotic]) {
    const result = validateProfessionalLayoutCapability({ ...layoutFixtureCapability, flowTypes });
    assert.equal(result.ok, false);
  }
});

test("Site Documents accept layout only for opted-in packages and registered section targets", () => {
  const document = structuredClone(SERENE_STUDIO_DEFAULT_DOCUMENT);
  const hero = document.sections.find((item) => item.type === "hero");
  hero.layout = {
    contractVersion: 1,
    flow: { type: "stack", columns: 1 },
    elements: { "props.headline": { width: "full" } }
  };
  assert.equal(validateSiteDocument(document, PROFESSIONAL_LAYOUT_FIXTURE_PACKAGE.manifest).length, 0);
  const unsupported = validateSiteDocument(document, SERENE_STUDIO_MANIFEST);
  assert.ok(unsupported.some((item) => item.code === "layout_capability_required"));
});

test("package layout declarations must point to a registered section property schema", () => {
  const manifest = {
    ...PROFESSIONAL_LAYOUT_FIXTURE_PACKAGE.manifest,
    professionalEditing: {
      ...PROFESSIONAL_LAYOUT_FIXTURE_PACKAGE.manifest.professionalEditing,
      layout: { ...layoutFixtureCapability, elementTargets: ["props.notARegisteredProperty"] }
    }
  };
  const issues = validatePackageManifest(manifest);
  assert.ok(issues.some((item) => item.code === "layout_target_not_in_package_schema"));
});


test("shared renderer adapter maps only validated enums to fixed CSS tokens", () => {
  const document = {
    sections: [{
      id: "sec_hero",
      type: "hero",
      layout: {
        contractVersion: 1,
        flow: { type: "grid", width: "wide", alignment: "stretch", gap: "comfortable", columns: 2 },
        elements: { "props.headline": { width: "full", alignment: "center" } },
        responsive: {
          tablet: { flow: { columns: 1 } },
          mobile: { flow: { gap: "compact" } }
        }
      }
    }]
  };
  const css = buildProfessionalLayoutCss(document, PROFESSIONAL_LAYOUT_FIXTURE_PACKAGE.manifest);
  assert.match(css, /\[id="sec_hero"\]\{display:grid;grid-template-columns:repeat\(2,minmax\(0,1fr\)\);max-width:72rem;margin-inline:auto;align-items:stretch;gap:1\.5rem\}/);
  assert.match(css, /\[data-av-path="props\.headline"\]\{max-width:none;text-align:center\}/);
  assert.match(css, /@media\s*\(max-width:\s*900px\)/);
  assert.match(css, /@media\s*\(max-width:\s*600px\)/);
  assert.match(css, /grid-template-columns:repeat\(1,minmax\(0,1fr\)\)/);
  assert.doesNotMatch(css, /calc\(|expression\(|javascript:/i);
});

test("renderer adapter emits no layout CSS for packages without an opt-in capability", () => {
  const document = { sections: [{ id: "sec_hero", layout: { contractVersion: 1, flow: { type: "stack" } } }] };
  assert.equal(buildProfessionalLayoutCss(document, SERENE_STUDIO_MANIFEST), "");
  assert.equal(buildProfessionalLayoutCss(document, undefined), "");
});

test("renderer adapter ignores invalid section IDs and invalid layout values", () => {
  const document = {
    sections: [
      { id: "sec_bad\"]{color:red}/*", layout: { contractVersion: 1, flow: { type: "stack" } } },
      { id: "sec_hero", type: "hero", layout: { contractVersion: 1, flow: { type: "not-a-token" } } }
    ]
  };
  assert.equal(buildProfessionalLayoutCss(document, PROFESSIONAL_LAYOUT_FIXTURE_PACKAGE.manifest), "");
});


test("both package renderers use the same layout adapter for preview and published output", () => {
  const serene = readFileSync(new URL("../../src/site-studio/renderer/SereneStudioRenderer.jsx", import.meta.url), "utf8");
  const solstice = readFileSync(new URL("../../src/site-studio/renderer/SolsticeRoasteryRenderer.jsx", import.meta.url), "utf8");
  for (const source of [serene, solstice]) {
    assert.match(source, /buildProfessionalLayoutCss\(document,/);
    assert.match(source, /data-professional-layouts/);
    assert.doesNotMatch(source, /preview\s*\?[^:]+buildProfessionalLayoutCss/);
  }
});


test("renderer adapter rejects a target registered for a different section type", () => {
  const document = {
    sections: [{
      id: "sec_about",
      type: "about",
      layout: {
        contractVersion: 1,
        elements: { "props.headline": { width: "full" } }
      }
    }]
  };
  assert.equal(buildProfessionalLayoutCss(document, PROFESSIONAL_LAYOUT_FIXTURE_PACKAGE.manifest), "");
});
