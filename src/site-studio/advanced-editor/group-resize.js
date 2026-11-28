const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

/**
 * Calculate a proportional resize for a multi-selection in canvas coordinates.
 * DOM measurement and style mutation stay in the editor; this function is pure
 * so the transform geometry can be exercised without a browser.
 */
export const calculateGroupResizePreview = ({
  entries,
  bounds,
  handle,
  startX,
  startY,
  clientX,
  clientY,
  zoomScale
}) => {
  if (!Array.isArray(entries) || entries.length < 2 || !bounds || !Number.isFinite(zoomScale) || zoomScale <= 0) return null;

  if (typeof handle !== "string" || !["n", "e", "s", "w", "nw", "ne", "sw", "se"].includes(handle)) return null;

  const finite = (value) => Number.isFinite(value);
  if (![bounds.left, bounds.right, bounds.top, bounds.bottom, startX, startY, clientX, clientY].every(finite)) return null;
  if (!entries.every((entry) =>
    finite(entry.baseX) && finite(entry.baseY) &&
    finite(entry.baseWidth) && entry.baseWidth > 0 &&
    finite(entry.baseHeight) && entry.baseHeight > 0 &&
    entry.rect && [entry.rect.left, entry.rect.right, entry.rect.top, entry.rect.bottom].every(finite)
  )) return null;

  const baseWidth = bounds.right - bounds.left;
  const baseHeight = bounds.bottom - bounds.top;
  if (!Number.isFinite(baseWidth) || !Number.isFinite(baseHeight) || baseWidth <= 0 || baseHeight <= 0) return null;

  const hasHorizontal = handle.includes("e") || handle.includes("w");
  const hasVertical = handle.includes("n") || handle.includes("s");
  if (!hasHorizontal && !hasVertical) return null;

  const directionX = handle.includes("w") ? -1 : 1;
  const directionY = handle.includes("n") ? -1 : 1;
  const rawScaleX = hasHorizontal ? (baseWidth + (clientX - startX) * directionX) / baseWidth : 1;
  const rawScaleY = hasVertical ? (baseHeight + (clientY - startY) * directionY) / baseHeight : 1;
  const requestedFactor = hasHorizontal && hasVertical
    ? (Math.abs(rawScaleX - 1) >= Math.abs(rawScaleY - 1) ? rawScaleX : rawScaleY)
    : hasHorizontal ? rawScaleX : rawScaleY;

  const minFactor = Math.min(1, Math.max(...entries.map((entry) => Math.max(40 / entry.baseWidth, 24 / entry.baseHeight))));
  const maxFactor = Math.min(...entries.map((entry) => Math.min(2000 / entry.baseWidth, 2000 / entry.baseHeight)));
  if (!Number.isFinite(requestedFactor) || !Number.isFinite(minFactor) || !Number.isFinite(maxFactor) || minFactor > maxFactor) return null;

  const factor = clamp(requestedFactor, minFactor, maxFactor);
  const anchorX = handle.includes("w") ? bounds.right : handle.includes("e") ? bounds.left : (bounds.left + bounds.right) / 2;
  const anchorY = handle.includes("n") ? bounds.bottom : handle.includes("s") ? bounds.top : (bounds.top + bounds.bottom) / 2;

  const previewEntries = entries.map((entry) => {
    const centerX = (entry.rect.left + entry.rect.right) / 2;
    const centerY = (entry.rect.top + entry.rect.bottom) / 2;
    const nextCenterX = anchorX + (centerX - anchorX) * factor;
    const nextCenterY = anchorY + (centerY - anchorY) * factor;
    const nextWidth = entry.baseWidth * factor;
    const nextHeight = entry.baseHeight * factor;
    const rotation = (Number.isFinite(entry.baseRotation) ? entry.baseRotation : 0) * Math.PI / 180;
    const localCenterShiftX = (nextWidth - entry.baseWidth) / 2;
    const localCenterShiftY = (nextHeight - entry.baseHeight) / 2;
    const parentCenterShiftX = localCenterShiftX * Math.cos(rotation) - localCenterShiftY * Math.sin(rotation);
    const parentCenterShiftY = localCenterShiftX * Math.sin(rotation) + localCenterShiftY * Math.cos(rotation);
    return {
      path: entry.path,
      x: clamp(entry.baseX + (nextCenterX - centerX) / zoomScale - parentCenterShiftX, -2000, 2000),
      y: clamp(entry.baseY + (nextCenterY - centerY) / zoomScale - parentCenterShiftY, -2000, 2000),
      width: nextWidth,
      height: nextHeight
    };
  });

  return { factor, previewEntries };
};


/**
 * Keep the opposite local edge anchored when a rotated element is resized.
 * Layout translations are expressed in the parent's coordinate system, so
 * the local width/height correction must be rotated before it is applied.
 */
export const calculateAnchoredResizePosition = ({
  baseX, baseY, baseWidth, baseHeight, width, height, rotation, handle
}) => {
  const values = [baseX, baseY, baseWidth, baseHeight, width, height, rotation];
  if (!values.every(Number.isFinite) || baseWidth <= 0 || baseHeight <= 0 || width <= 0 || height <= 0) return null;
  if (typeof handle !== "string" || !["n", "e", "s", "w", "nw", "ne", "sw", "se"].includes(handle)) return null;
  // Canvas elements rotate around their CSS center (50% 50%). Account for
  // the center moving as the layout box changes size, then rotate the
  // anchored-edge correction into the parent's coordinate space.
  const deltaWidth = width - baseWidth;
  const deltaHeight = height - baseHeight;
  const signX = handle.includes("w") ? -1 : handle.includes("e") ? 1 : 0;
  const signY = handle.includes("n") ? -1 : handle.includes("s") ? 1 : 0;
  const radians = rotation * Math.PI / 180;
  const localX = signX * deltaWidth / 2;
  const localY = signY * deltaHeight / 2;
  const x = baseX - deltaWidth / 2 + localX * Math.cos(radians) - localY * Math.sin(radians);
  const y = baseY - deltaHeight / 2 + localX * Math.sin(radians) + localY * Math.cos(radians);
  return {
    x: clamp(x, -2000, 2000),
    y: clamp(y, -2000, 2000)
  };
};
