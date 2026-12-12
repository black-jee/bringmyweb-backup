import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { readEasyEditingPath } from "../../src/site-studio/editor/easy-editing-paths.js";
import { createUniversalSimpleEditingManifest } from "../../src/site-studio/editor/simple-editor-manifest-adapter.js";
import { SERENE_STUDIO_MANIFEST } from "../../src/site-studio/packages/serene-studio/manifest.js";
import { SERENE_STUDIO_DEFAULT_DOCUMENT } from "../../src/site-studio/packages/serene-studio/default-document.js";
import { SOLSTICE_ROASTERY_MANIFEST } from "../../src/site-studio/packages/solstice-roastery/manifest.js";
import { SOLSTICE_ROASTERY_DEFAULT_DOCUMENT } from "../../src/site-studio/packages/solstice-roastery/default-document.js";
import { BHAVISHYA_RESIDENCES_MANIFEST } from "../../src/site-studio/packages/bhavishya-residences/manifest.js";
import { BHAVISHYA_RESIDENCES_DEFAULT_DOCUMENT } from "../../src/site-studio/packages/bhavishya-residences/default-document.js";
import { MAISON_VELOUR_MANIFEST } from "../../src/site-studio/packages/maison-velour/manifest.js";
import { MAISON_VELOUR_DEFAULT_DOCUMENT } from "../../src/site-studio/packages/maison-velour/default-document.js";
import { LUMEN_FOLIO_MANIFEST } from "../../src/site-studio/packages/lumen-folio/manifest.js";
import { LUMEN_FOLIO_DEFAULT_DOCUMENT } from "../../src/site-studio/packages/lumen-folio/default-document.js";
import { VIBE_CARD_MANIFEST } from "../../src/site-studio/packages/vibe-card/manifest.js";
import { VIBE_CARD_DEFAULT_DOCUMENT } from "../../src/site-studio/packages/vibe-card/default-document.js";

test("Easy Editing reads schema paths from complete section objects", () => {
  const section = {
    id: "sec_hero",
    type: "hero",
    props: {
      headline: "A heading that must stay visible in its editor",
      content: { subtitle: "Nested section content" },
      items: [{ id: "item_1", title: "First item" }]
    }
  };
  assert.equal(readEasyEditingPath(section, "props.headline"), section.props.headline);
  assert.equal(readEasyEditingPath(section, "props.content.subtitle"), "Nested section content");
  assert.deepEqual(readEasyEditingPath(section, "props.items"), section.props.items);
});

test("Easy Editing also reads normalized paths from props and collection item objects", () => {
  const props = { headline: "Hero title", items: [{ id: "item_1", title: "Item title" }] };
  assert.equal(readEasyEditingPath(props, "props.headline"), "Hero title");
  assert.equal(readEasyEditingPath(props.items[0], "title"), "Item title");
});

test("mobile keyboard opening resizes the content viewport without disabling pinch zoom", () => {
  const html = readFileSync("index.html", "utf8");
  assert.match(html, /name="viewport" content="[^"]*interactive-widget=resizes-content/);
  assert.doesNotMatch(html, /maximum-scale\s*=\s*1|user-scalable\s*=\s*no/i);
});

test("Easy Editing selection preserves the desktop viewport and keeps the preview at its natural scale", () => {
  const editor = readFileSync("src/site-studio/editor/EasyEditingTemplateEditor.jsx", "utf8");
  const css = readFileSync("src/site-studio/editor/easy-editing.css", "utf8");
  assert.ok(editor.includes("readEasyEditingPath(selectedSection, selectedField.path)"));
  assert.ok(editor.includes("readEasyEditingPath(section, path)"));
  assert.doesNotMatch(editor, /scrollIntoView|window\.scrollTo\(/);
  const selection=editor.slice(editor.indexOf("const selectStackSection ="),editor.indexOf("const upload = async"));
  assert.doesNotMatch(selection,/restoreEditorViewport/);
  assert.equal((editor.match(/restoreEditorViewport\(window,/g)||[]).length,2);
  assert.match(editor,/restoreEditorViewport\(window,c\.scroll\)/);
  assert.match(editor,/restoreEditorViewport\(window,customerScrollRef\.current\)/);
  assert.match(css, /\.easy-editing__panel,\.easy-editing__content-panel\{[^}]*position:fixed/);
  assert.match(css, /\.easy-editing__panel,\.easy-editing__content-panel\{[^}]*transform:translate3d\(var\(--easy-panel-x,0\),var\(--easy-panel-y,0\),0\)/);
  assert.match(editor, /event\.preventDefault\(\);/);
  assert.match(editor, /event\.stopPropagation\(\);/);
  assert.match(editor, /onClickCapture=\{selectFromCanvas\}/);
  assert.match(editor, /onSubmitCapture=\{/);
  assert.match(editor, /onDoubleClickCapture=\{/);
  assert.match(css, /\.easy-editing__render\{[^}]*transform:none!important/);
  assert.match(css, /\.easy-editing__render\{[^}]*zoom:1!important/);
  assert.match(css, /\.easy-editing__render \[data-av-path\]\{[^}]*touch-action:manipulation/);
  assert.match(css, /\.easy-editing__field input[^}]*font-size:16px/s);
  assert.match(css, /\.easy-editing__field input:not\(\[type=checkbox\]\):not\(\[type=file\]\)[\s\S]*?font-size:16px!important/);
  assert.match(css, /\.easy-editing__field textarea[\s\S]*?font-size:16px!important/);
  assert.match(css, /\.easy-editing__field select[\s\S]*?font-size:16px!important/);
  assert.match(css, /touch-action:manipulation/);
});

const starterPackages = [
  ["Serene Studio", SERENE_STUDIO_MANIFEST, SERENE_STUDIO_DEFAULT_DOCUMENT],
  ["Solstice Roastery & Bakehouse", SOLSTICE_ROASTERY_MANIFEST, SOLSTICE_ROASTERY_DEFAULT_DOCUMENT],
  ["Bhavishya Residences", BHAVISHYA_RESIDENCES_MANIFEST, BHAVISHYA_RESIDENCES_DEFAULT_DOCUMENT],
  ["Maison Velour", MAISON_VELOUR_MANIFEST, MAISON_VELOUR_DEFAULT_DOCUMENT],
  ["Lumen Folio", LUMEN_FOLIO_MANIFEST, LUMEN_FOLIO_DEFAULT_DOCUMENT],
  ["Vibe Card", VIBE_CARD_MANIFEST, VIBE_CARD_DEFAULT_DOCUMENT]
];

test("all six templates provide a starter value or safe schema default for every Easy Editing field", () => {
  for (const [name, manifest, starter] of starterPackages) {
    const adapted = createUniversalSimpleEditingManifest(manifest, starter);
    for (const definition of adapted.sections) {
      const section = starter.sections.find((item) => item.type === definition.type);
      if (!section) continue;
      for (const field of definition.editor || []) {
        const value = readEasyEditingPath(section, field.path);
        assert.ok(value !== undefined || field.defaultValue !== undefined, name + " " + definition.type + "." + field.id + " must have a starter value or declared default");
        if (field.control === "collection") {
          assert.ok(Array.isArray(value ?? field.defaultValue), name + " " + definition.type + "." + field.id + " must resolve to a collection");
        }
      }
    }
  }
});


test("Easy Editing canvas blocks template-owned navigation and actions before target handlers run", () => {
  const editor = readFileSync("src/site-studio/editor/EasyEditingTemplateEditor.jsx", "utf8");
  const handlerStart = editor.indexOf("const selectFromCanvas = (event) => {");
  const handlerEnd = editor.indexOf("\n  const upload =", handlerStart);
  assert.ok(handlerStart >= 0 && handlerEnd > handlerStart, "canvas click handler must exist");
  const handler = editor.slice(handlerStart, handlerEnd);
  assert.ok(handler.indexOf("event.preventDefault();") < handler.indexOf('event.target.closest?.("[data-av-path]")'), "default navigation must be blocked before checking editable markers");
  assert.ok(handler.indexOf("event.stopPropagation();") < handler.indexOf('event.target.closest?.("[data-av-path]")'), "template React handlers must not receive preview clicks");
  assert.match(editor, /onSubmitCapture=\{\(event\) => \{ event\.preventDefault\(\); event\.stopPropagation\(\); \}\}/);
});


test("collection field edits and completed collection uploads use the latest document snapshot", () => {
  const editor = readFileSync("src/site-studio/editor/EasyEditingTemplateEditor.jsx", "utf8");
  const helperStart = editor.indexOf("const updateCollectionField =");
  const helperEnd = editor.indexOf("\n  const openStackEditing", helperStart);
  assert.ok(helperStart >= 0 && helperEnd > helperStart, "shared latest-snapshot collection updater must exist");
  const helper = editor.slice(helperStart, helperEnd);
  assert.match(helper, /setDocument\(\(current\) =>/);
  assert.match(helper, /current\.sections\.find/);
  assert.match(helper, /readEasyEditingPath\(section, path\)/);
  assert.match(helper, /updateSimpleEditorCollectionItem/);

  const uploadStart = editor.indexOf("const uploadCollection = async");
  const uploadEnd = editor.indexOf("\n  const save =", uploadStart);
  assert.ok(uploadStart >= 0 && uploadEnd > uploadStart, "collection upload handler must exist");
  const upload = editor.slice(uploadStart, uploadEnd);
  assert.doesNotMatch(upload, /document\.sections\.find/);
  assert.ok(upload.indexOf("collectionUploadTarget(sectionType,path,itemId,itemFieldId)")<upload.indexOf("await onUploadImage(prepared)"));
  assert.ok(upload.indexOf("await onUploadImage(prepared)")<upload.indexOf("updateCollectionField("));
  assert.match(editor,/itemField\?\.control==="image-asset"/);
  assert.match(upload, /updateCollectionField\(/);
  assert.match(editor, /uploadDisabled=\{Boolean\(uploading\)\}/);
  assert.match(editor, /disabled=\{uploading \|\| uploadDisabled \|\| editingDisabled\}/);

});


test("image uploads disclose that public-bucket assets are publicly accessible before publishing", () => {
  const editor = readFileSync("src/site-studio/editor/EasyEditingTemplateEditor.jsx", "utf8");
  assert.match(editor, /Uploaded images are publicly accessible by URL, even before your website is published/);
  assert.match(editor, /Only upload images you intend to share publicly/);
});

test("Save and Publish stay unavailable while an image upload is still in progress", () => {
  const editor = readFileSync("src/site-studio/editor/EasyEditingTemplateEditor.jsx", "utf8");
  assert.match(editor, /onClick=\{save\} disabled=\{saving \|\| Boolean\(uploading\) \|\| issues\.length > 0 \|\| \(flowEnabled&&\(!flowOnline\|\|Boolean\(flowConflict\)\)\)\}><Save size=\{16\} aria-hidden="true"\/>Save changes<\/button>/);
  assert.match(editor,/onClick=\{flowEnabled\?[^\n]+:publish\} disabled=\{saving \|\| Boolean\(uploading\) \|\| \(!flowEnabled&&issues\.length > 0\)\}><Globe/);
  assert.match(editor,/if \(saving \|\| uploading \|\| issues\.length \|\| operationRef\.current \|\| \(flowEnabled&&\(!flowOnline\|\|conflictRef\.current\)\)\) return;/);
  const review=readFileSync("src/site-studio/editor/FlowPublishReview.jsx","utf8");
  assert.match(review,/disabled=\{busy\|\|!review\.canContinue\} onClick=\{onContinue\}/);
});

test("document editing controls are locked while Save or Publish is in flight", () => {
  const editor = readFileSync("src/site-studio/editor/EasyEditingTemplateEditor.jsx", "utf8");
  assert.match(editor, /editingDisabled = false/);
  assert.match(editor, /disabled=\{editingDisabled\}/);
  assert.match(editor, /disabled: editingDisabled/);
  assert.match(editor, /editingDisabled=\{editingDisabled\}/);
  assert.match(editor, /disabled=\{editingDisabled \|\| value\.length/);
  assert.match(editor, /editingDisabled=\{saving\}/);
  assert.match(editor,/disabled=\{saving\|\|Boolean\(uploading\)\|\|\(flowEnabled&&[^\n]+ onChange=\{\(event\) => \{ if \(saving\|\|operationRef\.current\) return;/);
  assert.match(editor, /if \(saving\) return; setDocument/);
  assert.match(editor, /const upload = async[^\n]*if \(saving\) return;/);
  assert.match(editor, /const uploadCollection = async[^\n]*if \(saving\) return;/);
});

test("Easy Editing prevents leaving while a save or image upload is in progress", () => {
  const editor = readFileSync("src/site-studio/editor/EasyEditingTemplateEditor.jsx", "utf8");
  assert.match(editor, /className="easy-editing__back" onClick=\{onExit\} disabled=\{saving \|\| Boolean\(uploading\)\}/);
});


test("active Easy Editing exposes accessible, bounded collection reorder controls", () => {
  const editor = readFileSync("src/site-studio/editor/EasyEditingTemplateEditor.jsx", "utf8");
  assert.match(editor, /moveSimpleEditorCollectionItem/);
  assert.match(editor, />Move up<\/button>/);
  assert.match(editor, />Move down<\/button>/);
  assert.match(editor, /disabled=\{editingDisabled \|\| index === 0\}/);
  assert.match(editor, /disabled=\{editingDisabled \|\| index === value\.length - 1\}/);
  assert.match(editor, /aria-label=\{"Move " \+ \(definition\.itemLabel \|\| "item"\) \+ " " \+ \(index \+ 1\) \+ " up"\}/);
  assert.match(editor, /aria-label=\{"Move " \+ \(definition\.itemLabel \|\| "item"\) \+ " " \+ \(index \+ 1\) \+ " down"\}/);
});

test("Easy Editing shares a synchronous lock across saves publishes and uploads", () => {
  const editor = readFileSync("src/site-studio/editor/EasyEditingTemplateEditor.jsx", "utf8");
  assert.match(editor, /const operationRef = useRef\(false\)/);
  for (const name of ["upload", "uploadCollection", "save", "publish"]) {
    const start = editor.indexOf("const " + name + " = async");
    const end = editor.indexOf("\n  };", start);
    assert.ok(start >= 0 && end > start);
    const handler = editor.slice(start, end);
    assert.ok(handler.indexOf("operationRef.current") < handler.indexOf("operationRef.current = true"));
    assert.ok(handler.indexOf("operationRef.current = true") < handler.indexOf("await "));
    assert.match(handler, /finally \{ operationRef.current = false;/);
  }
});
