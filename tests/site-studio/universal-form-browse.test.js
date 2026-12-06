import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { UNIVERSAL_FORM_LIBRARY, UNIVERSAL_FORM_REGISTRY } from "../../src/site-studio/forms/form-catalogue.js";

const source = readFileSync(new URL("../../src/site-studio/editor/StackModeDirectWorkspace.jsx", import.meta.url), "utf8");
const libraryStyles = readFileSync(new URL("../../src/site-studio/forms/universal-form-library.css", import.meta.url), "utf8");
const galleryStyles = readFileSync(new URL("../../src/site-studio/forms/universal-form-gallery-detail.css", import.meta.url), "utf8");
const formStyles = readFileSync(new URL("../../src/site-studio/forms/universal-form.css", import.meta.url), "utf8");

test("form library is contextual and no longer exposes preset or layout tabs", () => {
  const topbar = source.slice(source.indexOf('<header className="ss-direct-topbar">'), source.indexOf('<section className="ss-direct-page"'));
  assert.doesNotMatch(topbar, /Browse/);
  assert.match(topbar, /Add section/);
  assert.doesNotMatch(source, /Card layout|Minimal layout|ss-direct-form-layout-option/);
  assert.match(source, /ss-direct-form-add/);
});

test("gallery thumbnails open a separate full-screen preview with back and select actions", () => {
  assert.match(source, /selectedFormPreview/);
  assert.match(source, /ss-form-library-card/);
  assert.match(source, /setSelectedFormPreview\(form\)/);
  assert.match(source, /ss-form-library-back/);
  assert.match(source, /Replace form/);
  assert.match(source, /Add this form/);
  assert.match(source, /<UniversalFormSection section=/);
  assert.match(galleryStyles, /ss-form-library-detail__content/);
  assert.match(galleryStyles, /ss-form-library-detail__footer/);
});

test("form selection distinguishes additive insertion from confirmed replacement", () => {
  assert.match(source, /const selectUniversalForm = \(form\)/);
  assert.ok(source.includes('openFormLibrary("add")'));
  assert.ok(source.includes('openFormLibrary("replace")'));
  assert.ok(source.includes('formLibraryMode === "replace" && !window.confirm'));
  assert.ok(source.includes("placeSectionForm(current, replacement, { mode: formLibraryMode, anchorId: selectedId })"));
  assert.ok(source.includes("formInsertLock.current = true"));
});

test("Stack Mode explicitly loads form CSS and isolates form controls from template resets", () => {
  assert.match(source, /\.\.\/forms\/universal-form\.css/);
  assert.match(libraryStyles, /\.ss-direct-canvas \.dimw-universal-form/);
  assert.match(galleryStyles, /ss-form-library-live-preview/);
  assert.match(libraryStyles, /@media\(max-width:600px\)/);
  assert.match(galleryStyles, /@media\(max-width:680px\)/);
  assert.match(formStyles, /dimw-universal-form__body/);
  assert.doesNotMatch(libraryStyles + galleryStyles, /background:\s*#000|background:\s*black/i);
});

test("closing the full-screen preview returns to Choose Form instead of exiting the library", () => {
  assert.match(source, /if \(selectedFormPreview\) setSelectedFormPreview\(null\);\s*else setFormLibraryOpen\(false\)/);
  assert.match(source, /onClick=\{\(\) => setSelectedFormPreview\(null\)\} aria-label="Back to choose form"/);
  assert.match(source, /onClick=\{\(\) => setSelectedFormPreview\(null\)\}>← Back/);
});

test("full-screen form preview uses a centered responsive layout", () => {
  assert.match(galleryStyles, /\.ss-form-library-modal--detail \.ss-form-library-detail__content\s*\{[^}]*align-items:center/s);
  assert.match(galleryStyles, /\.ss-form-library-modal--detail \.ss-form-library-live-preview\s*\{[^}]*margin:0 auto/s);
  assert.match(galleryStyles, /\.ss-form-library-modal--detail \.ss-form-library-live-preview \.dimw-universal-form__inner/);
  assert.match(galleryStyles, /@media\(max-width:680px\)[\s\S]*ss-form-library-modal--detail/);
});

test("Stack Mode exposes advanced approved-pool field customization without changing Easy Editing", () => {
  assert.match(source, /UniversalFormAdvancedSettings/);
  assert.match(source, /createUniversalFormLibrarySection/);
  const editor = readFileSync(new URL("../../src/site-studio/forms/UniversalFormAdvancedSettings.jsx", import.meta.url), "utf8");
  assert.match(editor, /allowAddFromPool/);
  assert.match(editor, /lockedFieldIds/);
  assert.match(editor, /moveField/);
  assert.match(editor, /addOption/);
  assert.match(editor, /removeOption/);
  assert.match(editor, /validateUniversalFormLibraryDefinition/);
});
test("the gallery exposes six distinct forms with field-driven thumbnails", () => {
  assert.equal(UNIVERSAL_FORM_REGISTRY.list().length, 2, "legacy catalogue remains available for older saved pages");
  assert.equal(UNIVERSAL_FORM_LIBRARY.length, 6);
  assert.match(source, /filteredForms\.map/);
  assert.match(source, /No matching forms/);
  assert.match(source, /ss-form-library-preview__field--/);
  assert.doesNotMatch(source, /library needs more variety/);
  assert.deepEqual(UNIVERSAL_FORM_LIBRARY.map(form => form.formId), ["contact-form","customer-feedback","quote-request","appointment-request","product-inquiry","service-request"]);
});


test("inserting or replacing a form selects that instance without opening customization", () => {
  const selectForm = source.slice(source.indexOf("const selectUniversalForm = (form)"), source.indexOf("const addNativeSection"));
  assert.match(selectForm, /setFormCustomizerOpen\(false\)/);
  assert.ok(selectForm.includes('setSelectedId(formLibraryMode === "replace" ? selectedSection.id : replacement.id);'));
  assert.match(source, /const \[formCustomizerOpen, setFormCustomizerOpen\] = useState\(false\)/);
  assert.match(source, /className="ss-direct-form-edit"[^>]*onClick=\{\(\) => setFormCustomizerOpen\(true\)\}/);
});

test("form customizer is an explicit, aligned, independently scrollable surface", () => {
  assert.match(source, /ss-form-customizer-backdrop/);
  assert.match(source, /aria-labelledby="ss-form-customizer-title"/);
  assert.match(source, /className="ss-form-customizer__body"><UniversalFormAdvancedSettings/);
  assert.match(source, /aria-label="Close form customizer"/);
  assert.match(libraryStyles, /\.ss-form-customizer\s*\{[^}]*max-height:min\(90dvh,900px\)[^}]*overflow:hidden/s);
  assert.match(libraryStyles, /\.ss-form-customizer__body\s*\{[^}]*overflow-y:auto[^}]*overscroll-behavior:contain/s);
  assert.match(libraryStyles, /@media\(max-width:600px\)[\s\S]*\.ss-form-customizer\{width:100%;max-height:92dvh/);
  assert.match(source, /else if \(current\.formCustomizerOpen\) setFormCustomizerOpen\(false\)/);
});

 test("optional gallery detail CSS is gated without removing the existing form customizer styles", () => {
  assert.match(source, /if \(FORM_LIBRARY_ENABLED\) void import\("\.\.\/forms\/universal-form-gallery-detail\.css"\)/);
  assert.doesNotMatch(libraryStyles, /\.ss-form-library-modal--detail/);
  assert.match(galleryStyles, /\.ss-form-library-modal--detail/);
  assert.match(libraryStyles, /\.ss-form-customizer__body/);
});
