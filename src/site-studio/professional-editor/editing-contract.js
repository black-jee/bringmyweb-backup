import { prepareDraftDocument } from "../drafts/draft-service.js";
import { updateSectionProperty } from "../advanced-editor/document-model.js";

export const PROFESSIONAL_HISTORY_LIMIT = 50;

const clone = (value) => JSON.parse(JSON.stringify(value));
const same = (left, right) => JSON.stringify(left) === JSON.stringify(right);

function contractError(message, issues = []) {
  const error = new Error(message);
  error.issues = issues;
  return error;
}

function validateCandidate(document, manifest) {
  const prepared = prepareDraftDocument(document, manifest);
  if (!prepared.ok) {
    throw contractError("This change does not satisfy the registered template schema and JSON draft contract.", prepared.issues);
  }
  return prepared.document;
}

export function createProfessionalEditState(document, manifest, revision = 1) {
  if (!Number.isSafeInteger(revision) || revision < 1) {
    throw new TypeError("A positive saved draft revision is required.");
  }
  const snapshot = validateCandidate(document, manifest);
  return {
    document: clone(snapshot),
    savedDocument: snapshot,
    revision,
    past: [],
    future: [],
    dirty: false,
    conflict: null
  };
}

function assertEditableState(state) {
  if (!state || !state.document || !state.savedDocument) {
    throw new TypeError("A Professional Editing document state is required.");
  }
  if (state.conflict) {
    throw contractError("This draft has a revision conflict. Reopen the latest saved draft before saving again.");
  }
}

export function applyProfessionalOperation(state, manifest, operation) {
  assertEditableState(state);
  if (!operation || typeof operation !== "object" || Array.isArray(operation)) {
    throw new TypeError("A Professional Editing operation is required.");
  }

  let nextDocument;
  if (operation.type === "set-section-property") {
    const allowedKeys = new Set(["type", "sectionId", "path", "value"]);
    if (Object.keys(operation).some((key) => !allowedKeys.has(key))) {
      throw new TypeError("Unsupported operation fields are not allowed.");
    }
    const section = state.document.sections.find((item) => item.id === operation.sectionId);
    if (!section) throw new Error("The selected section no longer exists.");
    const definition = manifest.sections.find((item) => item.type === section.type);
    if (!definition) throw new Error("The selected section is not registered by this template.");
    const descriptor = definition.editor.find((field) => field.path === operation.path);
    if (!descriptor) {
      throw new TypeError("Professional Editing can only change fields explicitly registered by the template editor schema.");
    }
    nextDocument = updateSectionProperty(state.document, operation.sectionId, operation.path, operation.value);
  } else if (operation.type === "move-section") {
    const allowedKeys = new Set(["type", "sectionId", "direction"]);
    if (Object.keys(operation).some((key) => !allowedKeys.has(key))) {
      throw new TypeError("Unsupported operation fields are not allowed.");
    }
    if (!["up", "down"].includes(operation.direction)) {
      throw new TypeError("Section movement direction must be up or down.");
    }
    const currentIndex = state.document.sections.findIndex((item) => item.id === operation.sectionId);
    if (currentIndex < 0) throw new Error("The selected section no longer exists.");
    const targetIndex = currentIndex + (operation.direction === "up" ? -1 : 1);
    if (targetIndex < 0 || targetIndex >= state.document.sections.length) return state;
    const sections = [...state.document.sections];
    [sections[currentIndex], sections[targetIndex]] = [sections[targetIndex], sections[currentIndex]];
    nextDocument = { ...state.document, sections };
  } else if (operation.type === "set-section-enabled") {
    const allowedKeys = new Set(["type", "sectionId", "enabled"]);
    if (Object.keys(operation).some((key) => !allowedKeys.has(key))) {
      throw new TypeError("Unsupported operation fields are not allowed.");
    }
    if (typeof operation.enabled !== "boolean") throw new TypeError("Section enabled state must be boolean.");
    const section = state.document.sections.find((item) => item.id === operation.sectionId);
    if (!section) throw new Error("The selected section no longer exists.");
    const definition = manifest.sections.find((item) => item.type === section.type);
    if (!definition) throw new Error("The selected section is not registered by this template.");
    if (definition.required && operation.enabled === false) {
      throw new TypeError("A required template section cannot be disabled.");
    }
    nextDocument = {
      ...state.document,
      sections: state.document.sections.map((item) => item.id === operation.sectionId
        ? { ...item, enabled: operation.enabled }
        : item)
    };
  } else {
    throw new TypeError("Unsupported Professional Editing operation.");
  }

  nextDocument = validateCandidate(nextDocument, manifest);
  if (same(nextDocument, state.document)) return state;

  const past = [...state.past, clone(state.document)].slice(-PROFESSIONAL_HISTORY_LIMIT);
  return {
    ...state,
    document: nextDocument,
    past,
    future: [],
    dirty: !same(nextDocument, state.savedDocument)
  };
}

export function discardProfessionalEdits(state) {
  if (!state || !state.document || !state.savedDocument) {
    throw new TypeError("A Professional Editing document state is required.");
  }
  const restored = clone(state.savedDocument);
  return {
    ...state,
    document: restored,
    past: [],
    future: [],
    dirty: false
  };
}

export function undoProfessionalEdit(state) {
  assertEditableState(state);
  if (!state.past.length) return state;
  const previous = state.past[state.past.length - 1];
  return {
    ...state,
    document: clone(previous),
    past: state.past.slice(0, -1),
    future: [clone(state.document), ...state.future].slice(0, PROFESSIONAL_HISTORY_LIMIT),
    dirty: !same(previous, state.savedDocument)
  };
}

export function redoProfessionalEdit(state) {
  assertEditableState(state);
  if (!state.future.length) return state;
  const next = state.future[0];
  return {
    ...state,
    document: clone(next),
    past: [...state.past, clone(state.document)].slice(-PROFESSIONAL_HISTORY_LIMIT),
    future: state.future.slice(1),
    dirty: !same(next, state.savedDocument)
  };
}

export function createProfessionalSaveSnapshot(state) {
  assertEditableState(state);
  if (!state.dirty) return null;
  return { revision: state.revision, document: clone(state.document) };
}

export function commitProfessionalSave(state, manifest, snapshot, result) {
  assertEditableState(state);
  if (!snapshot || snapshot.revision !== state.revision || !snapshot.document) {
    throw new TypeError("The save snapshot does not match the current draft revision.");
  }
  if (!result || result.revision !== snapshot.revision + 1) {
    throw new TypeError("The draft service did not return the next consecutive revision.");
  }
  const savedDocument = validateCandidate(result.document ?? snapshot.document, manifest);
  return {
    ...state,
    savedDocument,
    revision: result.revision,
    dirty: !same(state.document, savedDocument),
    conflict: null
  };
}

export function markProfessionalRevisionConflict(state, reason) {
  if (!state || !state.document) throw new TypeError("A Professional Editing document state is required.");
  return {
    ...state,
    dirty: !same(state.document, state.savedDocument),
    conflict: {
      code: "site_draft_revision_conflict",
      message: reason?.message || "A newer saved revision exists. Reopen the site to load it before continuing."
    }
  };
}
