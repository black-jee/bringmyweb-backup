import test from "node:test";
import assert from "node:assert/strict";
import { getSimpleEditorErrorMessage } from "../../src/site-studio/editor/simple-editor-errors.js";

test("Simple Editing explains stale draft conflicts without exposing database details", () => {
  const error = { code: "40001", message: "site_draft_revision_conflict", details: "internal detail" };
  assert.equal(
    getSimpleEditorErrorMessage(error, "Could not save changes."),
    "This website was changed elsewhere. Reopen the draft from My Sites before saving again."
  );
});

test("Simple Editing preserves safe image validation messages", () => {
  assert.equal(
    getSimpleEditorErrorMessage(new Error("Images must be 5 MB or smaller."), "Could not upload this image.", "upload"),
    "Images must be 5 MB or smaller."
  );
});

test("Simple Editing hides raw storage and protocol errors behind a helpful fallback", () => {
  const error = { code: "storage_unknown", message: "bucket internal policy denied", details: "private details" };
  assert.equal(
    getSimpleEditorErrorMessage(error, "Could not upload this image.", "upload"),
    "Could not upload this image."
  );
  assert.equal(
    getSimpleEditorErrorMessage(error, "Could not save changes."),
    "Could not save changes."
  );
});
