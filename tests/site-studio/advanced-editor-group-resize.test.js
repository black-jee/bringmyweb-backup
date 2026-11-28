import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(
  new URL("../../src/site-studio/advanced-editor/AdvancedVisualEditor.jsx", import.meta.url),
  "utf8"
);

test("multi-selection exposes proportional resize handles without enabling group rotation", () => {
  const begin = source.slice(source.indexOf("const beginTransform"), source.indexOf("const moveTransform"));
  assert.match(begin, /selectedElementPaths\.length > 1/);
  assert.match(begin, /if \(kind === "rotate"\) return/);
  assert.match(begin, /kind: "group"/);
  assert.match(begin, /baseWidth: element\.offsetWidth \|\| rect\.width \/ scale/);
  assert.match(begin, /baseHeight: element\.offsetHeight \|\| rect\.height \/ scale/);
});

test("group resize preserves individual rotations and scales each element from a shared anchor", () => {
  const move = source.slice(source.indexOf("const moveTransform"), source.indexOf("const finishTransform"));
  assert.match(move, /drag\.kind === "group"/);
  assert.match(move, /calculateGroupResizePreview\(/);
  assert.match(move, /zoomScale: scale/);
  assert.match(move, /drag\.previewEntries = result\.previewEntries/);
  assert.doesNotMatch(move, /entry\.element\.style\.rotate\s*=/);
  assert.match(move, /entry\.element\.style\.width = preview\.width/);
  assert.match(move, /entry\.element\.style\.height = preview\.height/);
  assert.match(source, /import \{ calculateAnchoredResizePosition, calculateGroupResizePreview \} from "\.\/group-resize\.js"/);
});

test("group resize commits as one document transaction and cancellation restores every element", () => {
  const finish = source.slice(source.indexOf("const finishTransform"), source.indexOf("const cancelTransform"));
  const cancel = source.slice(source.indexOf("const cancelTransform"), source.indexOf("const beginElementMove"));
  assert.match(finish, /commitDocument\(\(current\) => drag\.previewEntries\.reduce/);
  assert.match(finish, /updateElementLayout\(next, drag\.sectionId, entry\.path/);
  assert.match(finish, /x: entry\.x, y: entry\.y, width: entry\.width, height: entry\.height/);
  assert.doesNotMatch(finish, /Math\.round\(entry\.(?:x|y|width|height)\)/);
  assert.match(cancel, /drag\.kind === "group" \? drag\.entries/);
  assert.match(cancel, /Object\.assign\(entry\.element\.style, entry\.originalStyle\)/);
});

test("group resize handles are available while group rotation remains individual-only", () => {
  const overlayStart = source.indexOf("{transformBox&&selectedElementPath&&");
  const overlayEnd = source.indexOf("              </div>}", overlayStart);
  assert.ok(overlayStart >= 0 && overlayEnd > overlayStart, "group transform overlay must exist");
  const overlay = source.slice(overlayStart, overlayEnd);
  assert.match(overlay, /av-resize-handle/);
  assert.match(overlay, /!transformBox\.isGroup&&<button type="button" className="av-rotate-handle"/);
  assert.match(source, /Resize any handle to scale the selection proportionally/);
});

test("Escape cancels an active transform and delegates other keys to inline editing", () => {
  assert.match(source, /event\.key==="Escape"&&transformSessionRef\.current/);
  assert.match(source, /cancelTransform\(\);return;\}handleInlineKeyDown\(event\)/);
});


test("pointer release commits transforms while pointer cancellation and lost capture restore them", () => {
  assert.match(source, /onPointerUp=\{\(event\)=>\{finishElementMove\(event\);finishTransform\(event\);\}\}/);
  assert.match(source, /onPointerCancel=\{\(event\)=>\{cancelElementMove\(event\);cancelTransform\(event\);\}\}/);
  assert.match(source, /onLostPointerCapture=\{\(event\)=>\{cancelElementMove\(event\);cancelTransform\(event\);\}\}/);
  const cancel = source.slice(source.indexOf("const cancelTransform"), source.indexOf("const beginElementMove"));
  assert.match(cancel, /Object\.assign\(entry\.element\.style, entry\.originalStyle\)/);
  assert.match(cancel, /setAlignmentGuides\(\[\]\)/);
});
