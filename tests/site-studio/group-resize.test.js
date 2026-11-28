import test from "node:test";
import assert from "node:assert/strict";
import { calculateAnchoredResizePosition, calculateGroupResizePreview } from "../../src/site-studio/advanced-editor/group-resize.js";

const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-9, `expected ${actual} to be close to ${expected}`);
const base = { baseX: 100, baseY: 200, baseWidth: 120, baseHeight: 60, width: 100, height: 50 };

test("unrotated west and north resize keep the opposite edges anchored", () => {
  assert.deepEqual(calculateAnchoredResizePosition({ ...base, height: base.baseHeight, rotation: 0, handle: "w" }), { x: 120, y: 200 });
  assert.deepEqual(calculateAnchoredResizePosition({ ...base, width: base.baseWidth, rotation: 0, handle: "n" }), { x: 100, y: 210 });
});

test("rotated west resize accounts for the center-origin box shift", () => {
  const result = calculateAnchoredResizePosition({ ...base, height: base.baseHeight, rotation: 90, handle: "w" });
  near(result.x, 110); near(result.y, 210);
});

test("rotated north resize accounts for the center-origin box shift", () => {
  const result = calculateAnchoredResizePosition({ ...base, width: base.baseWidth, rotation: 90, handle: "n" });
  near(result.x, 95); near(result.y, 205);
});

test("rotated corner resize combines center-origin and anchored-edge corrections", () => {
  const result = calculateAnchoredResizePosition({ ...base, rotation: 45, handle: "nw" });
  near(result.x, 110 + 10 * Math.SQRT1_2 - 5 * Math.SQRT1_2);
  near(result.y, 205 + 10 * Math.SQRT1_2 + 5 * Math.SQRT1_2);
});

test("east and south handles keep their opposite edges fixed with center-origin rotation", () => {
  const east = calculateAnchoredResizePosition({ ...base, width: 140, height: 60, rotation: 90, handle: "e" });
  near(east.x, 90); near(east.y, 210);
  const south = calculateAnchoredResizePosition({ ...base, width: 120, height: 80, rotation: 90, handle: "s" });
  near(south.x, 90); near(south.y, 190);
});

test("resize anchoring rejects invalid geometry and clamps safe layout bounds", () => {
  assert.equal(calculateAnchoredResizePosition({ ...base, rotation: Infinity, handle: "w" }), null);
  assert.equal(calculateAnchoredResizePosition({ ...base, rotation: 0, handle: "middle" }), null);
  assert.deepEqual(calculateAnchoredResizePosition({ ...base, baseX: 1995, width: 40, height: base.baseHeight, rotation: 0, handle: "w" }), { x: 2000, y: 200 });
});


test("group resize preserves unrotated element center placement while scaling", () => {
  const entries = [
    { path: "a", baseX: 10, baseY: 10, baseWidth: 20, baseHeight: 20, baseRotation: 0, rect: { left: 10, right: 30, top: 10, bottom: 30 } },
    { path: "b", baseX: 70, baseY: 70, baseWidth: 20, baseHeight: 20, baseRotation: 0, rect: { left: 70, right: 90, top: 70, bottom: 90 } }
  ];
  const result = calculateGroupResizePreview({ entries, bounds: { left: 0, right: 100, top: 0, bottom: 100 }, handle: "se", startX: 100, startY: 100, clientX: 120, clientY: 120, zoomScale: 1 });
  assert.equal(result.factor, 1.2);
  assert.deepEqual(result.previewEntries[0], { path: "a", x: 12, y: 12, width: 24, height: 24 });
});

test("group resize rotates each element's center correction into parent coordinates", () => {
  const entries = [
    { path: "a", baseX: 10, baseY: 10, baseWidth: 20, baseHeight: 20, baseRotation: 90, rect: { left: 10, right: 30, top: 10, bottom: 30 } },
    { path: "b", baseX: 70, baseY: 70, baseWidth: 20, baseHeight: 20, baseRotation: 0, rect: { left: 70, right: 90, top: 70, bottom: 90 } }
  ];
  const result = calculateGroupResizePreview({ entries, bounds: { left: 0, right: 100, top: 0, bottom: 100 }, handle: "se", startX: 100, startY: 100, clientX: 120, clientY: 120, zoomScale: 1 });
  assert.equal(result.factor, 1.2);
  near(result.previewEntries[0].x, 16);
  near(result.previewEntries[0].y, 12);
  near(result.previewEntries[1].x, 84);
  near(result.previewEntries[1].y, 84);
});
