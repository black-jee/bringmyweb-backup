import test from "node:test";
import assert from "node:assert/strict";
import { calculateGroupResizePreview } from "../../src/site-studio/advanced-editor/group-resize.js";

const bounds = { left: 0, right: 100, top: 0, bottom: 50 };
const entries = [
  {
    path: "hero.title",
    rect: { left: 0, right: 20, top: 0, bottom: 20 },
    baseX: 0, baseY: 0, baseWidth: 20, baseHeight: 20
  },
  {
    path: "hero.subtitle",
    rect: { left: 60, right: 100, top: 20, bottom: 40 },
    baseX: 5, baseY: -5, baseWidth: 40, baseHeight: 20
  }
];

test("corner resize scales every element proportionally around the opposite corner", () => {
  const result = calculateGroupResizePreview({
    entries, bounds, handle: "se", startX: 100, startY: 50,
    clientX: 200, clientY: 100, zoomScale: 1
  });

  assert.equal(result.factor, 2);
  assert.deepEqual(result.previewEntries, [
    { path: "hero.title", x: 0, y: 0, width: 40, height: 40 },
    { path: "hero.subtitle", x: 65, y: 15, width: 80, height: 40 }
  ]);
});

test("edge resize keeps the perpendicular group axis centred and respects canvas zoom", () => {
  const edgeEntries = [
    { path: "hero.title", rect: { left: 0, right: 50, top: 0, bottom: 40 }, baseX: 0, baseY: 0, baseWidth: 50, baseHeight: 40 },
    { path: "hero.subtitle", rect: { left: 60, right: 120, top: 20, bottom: 50 }, baseX: 5, baseY: -5, baseWidth: 60, baseHeight: 30 }
  ];
  const edgeBounds = { left: 0, right: 120, top: 0, bottom: 50 };
  const result = calculateGroupResizePreview({
    entries: edgeEntries, bounds: edgeBounds, handle: "w", startX: 0, startY: 25,
    clientX: -24, clientY: 25, zoomScale: 2
  });

  assert.equal(result.factor, 1.2);
  assert.deepEqual(result.previewEntries, [
    { path: "hero.title", x: -14.5, y: -4.5, width: 60, height: 48 },
    { path: "hero.subtitle", x: -4, y: -7, width: 72, height: 36 }
  ]);
});

test("group resize clamps scale to the smallest and largest supported element dimensions", () => {
  const singleLargeEntry = [{
    path: "hero.image",
    rect: { left: 0, right: 100, top: 0, bottom: 50 },
    baseX: 0, baseY: 0, baseWidth: 100, baseHeight: 50
  }, {
    path: "hero.caption",
    rect: { left: 100, right: 120, top: 0, bottom: 20 },
    baseX: 100, baseY: 0, baseWidth: 20, baseHeight: 20
  }];

  const minimum = calculateGroupResizePreview({
    entries: singleLargeEntry, bounds: { left: 0, right: 120, top: 0, bottom: 50 },
    handle: "e", startX: 120, startY: 25, clientX: -1000, clientY: 25, zoomScale: 1
  });
  assert.equal(minimum.factor, 1);
  assert.equal(minimum.previewEntries[1].width, 20, "existing undersized elements must not be force-expanded");

  const maximum = calculateGroupResizePreview({
    entries: singleLargeEntry, bounds: { left: 0, right: 120, top: 0, bottom: 50 },
    handle: "e", startX: 120, startY: 25, clientX: 12000, clientY: 25, zoomScale: 1
  });
  assert.equal(maximum.factor, 20);
  assert.equal(maximum.previewEntries[0].width, 2000);
  assert.equal(maximum.previewEntries[1].width, 400);
});

test("invalid or degenerate group geometry is rejected without a partial preview", () => {
  assert.equal(calculateGroupResizePreview({
    entries: entries.slice(0, 1), bounds, handle: "se",
    startX: 0, startY: 0, clientX: 10, clientY: 10, zoomScale: 1
  }), null);
  assert.equal(calculateGroupResizePreview({
    entries, bounds: { left: 0, right: 0, top: 0, bottom: 50 }, handle: "e",
    startX: 0, startY: 0, clientX: 10, clientY: 10, zoomScale: 1
  }), null);
  assert.equal(calculateGroupResizePreview({
    entries, bounds, handle: "e",
    startX: 0, startY: 0, clientX: 10, clientY: 10, zoomScale: 0
  }), null);
  assert.equal(calculateGroupResizePreview({
    entries, bounds, handle: "rotate",
    startX: 0, startY: 0, clientX: 10, clientY: 10, zoomScale: 1
  }), null);
});

test("all eight resize handles produce bounded positive group geometry", () => {
  for (const handle of ["n", "e", "s", "w", "nw", "ne", "sw", "se"]) {
    const result = calculateGroupResizePreview({
      entries, bounds, handle, startX: 50, startY: 25,
      clientX: 60, clientY: 35, zoomScale: 1
    });
    assert.ok(result, handle + " should produce a resize preview");
    assert.ok(result.factor > 0, handle + " must not invert the selection");
    for (const item of result.previewEntries) {
      assert.ok(item.width >= Math.min(40, entries[0].baseWidth) && item.width <= 2000);
      assert.ok(item.height >= Math.min(24, entries[0].baseHeight) && item.height <= 2000);
    }
  }
});


test("all eight handles preserve their opposite anchor and move in the declared direction", () => {
  const anchorEntries = [
    { path: "hero.first", rect: { left: 0, right: 40, top: 0, bottom: 24 }, baseX: 0, baseY: 0, baseWidth: 40, baseHeight: 24 },
    { path: "hero.second", rect: { left: 60, right: 100, top: 20, bottom: 44 }, baseX: 0, baseY: 0, baseWidth: 40, baseHeight: 24 }
  ];
  const anchorBounds = { left: 0, right: 100, top: 0, bottom: 44 };
  const cases = [
    { handle: "n", startX: 50, startY: 0, clientX: 50, clientY: -8.8, fixed: "bottom", expected: 1.2 },
    { handle: "e", startX: 100, startY: 20, clientX: 120, clientY: 20, fixed: "left", expected: 1.2 },
    { handle: "s", startX: 50, startY: 44, clientX: 50, clientY: 52.8, fixed: "top", expected: 1.2 },
    { handle: "w", startX: 0, startY: 20, clientX: -20, clientY: 20, fixed: "right", expected: 1.2 },
    { handle: "nw", startX: 0, startY: 0, clientX: -20, clientY: -8.8, fixed: "bottom-right", expected: 1.2 },
    { handle: "ne", startX: 100, startY: 0, clientX: 120, clientY: -8.8, fixed: "bottom-left", expected: 1.2 },
    { handle: "sw", startX: 0, startY: 44, clientX: -20, clientY: 52.8, fixed: "top-right", expected: 1.2 },
    { handle: "se", startX: 100, startY: 44, clientX: 120, clientY: 52.8, fixed: "top-left", expected: 1.2 }
  ];

  for (const item of cases) {
    const result = calculateGroupResizePreview({
      entries: anchorEntries, bounds: anchorBounds, handle: item.handle,
      startX: item.startX, startY: item.startY,
      clientX: item.clientX, clientY: item.clientY, zoomScale: 1
    });
    assert.equal(result.factor, item.expected, item.handle + " should scale outward");
    const rects = result.previewEntries.map((preview, index) => {
      const original = anchorEntries[index];
      const centerX = (original.rect.left + original.rect.right) / 2 + preview.x - original.baseX + (preview.width - original.baseWidth) / 2;
      const centerY = (original.rect.top + original.rect.bottom) / 2 + preview.y - original.baseY + (preview.height - original.baseHeight) / 2;
      return {
        left: centerX - preview.width / 2,
        right: centerX + preview.width / 2,
        top: centerY - preview.height / 2,
        bottom: centerY + preview.height / 2
      };
    });
    const next = rects.reduce((box, rect) => ({
      left: Math.min(box.left, rect.left), right: Math.max(box.right, rect.right),
      top: Math.min(box.top, rect.top), bottom: Math.max(box.bottom, rect.bottom)
    }), { left: Infinity, right: -Infinity, top: Infinity, bottom: -Infinity });

    if (item.fixed.includes("left")) assert.ok(Math.abs(next.left - anchorBounds.left) < 1e-9, item.handle + " must keep the left anchor");
    if (item.fixed.includes("right")) assert.ok(Math.abs(next.right - anchorBounds.right) < 1e-9, item.handle + " must keep the right anchor");
    if (item.fixed.includes("top")) assert.ok(Math.abs(next.top - anchorBounds.top) < 1e-9, item.handle + " must keep the top anchor");
    if (item.fixed.includes("bottom")) assert.ok(Math.abs(next.bottom - anchorBounds.bottom) < 1e-9, item.handle + " must keep the bottom anchor");
    if (item.handle.length === 1 && ["e", "w"].includes(item.handle)) {
      assert.ok(Math.abs((next.top + next.bottom) / 2 - (anchorBounds.top + anchorBounds.bottom) / 2) < 1e-9);
    }
    if (item.handle.length === 1 && ["n", "s"].includes(item.handle)) {
      assert.ok(Math.abs((next.left + next.right) / 2 - (anchorBounds.left + anchorBounds.right) / 2) < 1e-9);
    }
  }
});

test("group resize returns an unchanged preview for a zero-distance pointer release", () => {
  const result = calculateGroupResizePreview({
    entries, bounds, handle: "se", startX: 100, startY: 50,
    clientX: 100, clientY: 50, zoomScale: 1
  });
  assert.equal(result.factor, 1);
  assert.deepEqual(result.previewEntries, [
    { path: "hero.title", x: 0, y: 0, width: 20, height: 20 },
    { path: "hero.subtitle", x: 5, y: -5, width: 40, height: 20 }
  ]);
});

test("group resize rejects non-finite element geometry instead of returning a partial result", () => {
  const invalidEntries = [
    ...entries.slice(0, 1),
    { ...entries[1], rect: { ...entries[1].rect, right: Number.NaN } }
  ];
  assert.equal(calculateGroupResizePreview({
    entries: invalidEntries, bounds, handle: "se",
    startX: 100, startY: 50, clientX: 120, clientY: 60, zoomScale: 1
  }), null);
});
