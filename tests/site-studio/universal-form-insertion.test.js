import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createUniversalFormSection, insertUniversalFormBeforeFooter } from "../../src/site-studio/forms/form-insertion.js";

const manifest = JSON.parse(readFileSync(new URL("../../src/site-studio/packages/dimw-universal-business/schema.json", import.meta.url), "utf8"));
const document = JSON.parse(readFileSync(new URL("../../src/site-studio/packages/dimw-universal-business/default-data.json", import.meta.url), "utf8"));

test("creates a fresh repeatable universal form section from registered package capability", () => {
  const first = createUniversalFormSection({ manifest, formId: "contact.basic", formVersion: 1, layoutId: "form.card", layoutVersion: 1 });
  const second = createUniversalFormSection({ manifest, formId: "contact.basic", formVersion: 1, layoutId: "form.minimal", layoutVersion: 1 });
  assert.equal(first.type, "universal_form");
  assert.notEqual(first.id, second.id);
  assert.equal(first.props.layoutId, "form.card");
  assert.equal(second.props.layoutId, "form.minimal");
});

test("inserts multiple forms immediately before footer without changing existing sections", () => {
  const first = createUniversalFormSection({ manifest, formId: "contact.basic", formVersion: 1, layoutId: "form.card", layoutVersion: 1 });
  const second = createUniversalFormSection({ manifest, formId: "inquiry.general", formVersion: 1, layoutId: "form.minimal", layoutVersion: 1 });
  const next = insertUniversalFormBeforeFooter(document, first);
  const withSecond = insertUniversalFormBeforeFooter(next, second);
  const types = withSecond.sections.map((section) => section.type);
  assert.ok(types.indexOf("universal_form") < types.indexOf("footer"));
  assert.equal(types.filter((type) => type === "universal_form").length, 2);
  assert.deepEqual(document.sections.map((section) => section.id), next.sections.filter((section) => section.type !== "universal_form").map((section) => section.id));
});

test("rejects non-repeatable package registration, unknown forms, layouts and duplicate IDs", () => {
  assert.throws(() => createUniversalFormSection({ manifest: { sections: [{ type: "universal_form", required: false, singleton: true }] }, formId: "contact.basic", formVersion: 1, layoutId: "form.card", layoutVersion: 1 }), /repeatable/i);
  assert.throws(() => createUniversalFormSection({ manifest, formId: "missing", formVersion: 1, layoutId: "form.card", layoutVersion: 1 }), /not available/i);
  assert.throws(() => createUniversalFormSection({ manifest, formId: "contact.basic", formVersion: 1, layoutId: "missing", layoutVersion: 1 }), /layout is not available/i);
  const section = createUniversalFormSection({ manifest, formId: "contact.basic", formVersion: 1, layoutId: "form.card", layoutVersion: 1 });
  assert.throws(() => insertUniversalFormBeforeFooter({ sections: [section] }, section), /already exists/i);
});
