import test from "node:test";
import assert from "node:assert/strict";
import { getSimpleEditorIssueMessage } from "../../src/site-studio/editor/simple-editor-validation.js";

const document = {
  sections: [
    { id: "hero_1", type: "hero", props: {} },
    { id: "gallery_1", type: "gallery", props: {} }
  ]
};

test("validation copy maps indexed document paths to friendly section and field labels", () => {
  const message = getSimpleEditorIssueMessage({
    path: "$.sections[1].props.images[0].id",
    message: "Collection item IDs must be unique within their collection."
  }, document);
  assert.equal(message, "Gallery — gallery images — item 1: Collection item IDs must be unique within their collection.");
  assert.ok(!message.includes("$.sections"));
});

test("validation copy resolves publish paths that identify a section by ID", () => {
  const message = getSimpleEditorIssueMessage({
    path: "$.sections.gallery_1.props.items",
    message: "Add at least one item before publishing this section."
  }, document);
  assert.equal(message, "Gallery — items: Add at least one item before publishing this section.");
});

test("validation copy keeps useful messages when no section path can be resolved", () => {
  assert.equal(
    getSimpleEditorIssueMessage({ path: "$.registration", message: "Registration schema must be an object." }, document),
    "Registration schema must be an object."
  );
});
