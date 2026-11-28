const finite = (value) => typeof value === "number" && Number.isFinite(value);

const round = (value) => Math.round(value * 10) / 10;

export const CANVAS_ZOOM_MIN = 40;
export const CANVAS_ZOOM_MAX = 150;
export const CANVAS_ZOOM_STEP = 10;

export function clampCanvasZoom(value) {
  if (!finite(value)) return 100;
  return round(Math.min(CANVAS_ZOOM_MAX, Math.max(CANVAS_ZOOM_MIN, value)));
}

export function getNextCanvasZoom(current, direction) {
  const step = direction > 0 ? CANVAS_ZOOM_STEP : direction < 0 ? -CANVAS_ZOOM_STEP : 0;
  return clampCanvasZoom(clampCanvasZoom(current) + step);
}

/**
 * Convert a rendered element rectangle into coordinates relative to the
 * Professional canvas. These are read-only CSS-pixel measurements; they are
 * not persisted as layout styles or written into the Site Document.
 */
export function getRelativeCanvasBounds(canvasRect, elementRect, zoom = 1) {
  if (!finite(zoom) || zoom <= 0 || !canvasRect || !elementRect ||
      !finite(canvasRect.left) || !finite(canvasRect.top) ||
      !finite(canvasRect.width) || !finite(canvasRect.height) ||
      !finite(elementRect.left) || !finite(elementRect.top) ||
      !finite(elementRect.width) || !finite(elementRect.height) ||
      canvasRect.width <= 0 || canvasRect.height <= 0 ||
      elementRect.width < 0 || elementRect.height < 0) {
    return null;
  }

  return {
    x: round((elementRect.left - canvasRect.left) / zoom),
    y: round((elementRect.top - canvasRect.top) / zoom),
    width: round(elementRect.width / zoom),
    height: round(elementRect.height / zoom)
  };
}

/**
 * Convert a pointer position from browser client coordinates to canvas-local
 * CSS pixels. A zero-sized canvas is rejected rather than producing invalid
 * geometry for future transform operations.
 */
export function getCanvasPoint(clientX, clientY, canvasRect, zoom = 1) {
  if (!finite(zoom) || zoom <= 0 || !finite(clientX) || !finite(clientY) || !canvasRect ||
      !finite(canvasRect.left) || !finite(canvasRect.top) ||
      !finite(canvasRect.width) || !finite(canvasRect.height) ||
      canvasRect.width <= 0 || canvasRect.height <= 0) {
    return null;
  }

  return {
    x: round((clientX - canvasRect.left) / zoom),
    y: round((clientY - canvasRect.top) / zoom)
  };
}


/** Return the smallest canvas-local rectangle enclosing all valid selections. */
export function getUnionCanvasBounds(boundsList) {
  if (!Array.isArray(boundsList) || boundsList.length === 0) return null;
  const valid = boundsList.filter((bounds) =>
    bounds && finite(bounds.x) && finite(bounds.y) &&
    finite(bounds.width) && finite(bounds.height) &&
    bounds.width >= 0 && bounds.height >= 0
  );
  if (!valid.length) return null;
  const left = Math.min(...valid.map((bounds) => bounds.x));
  const top = Math.min(...valid.map((bounds) => bounds.y));
  const right = Math.max(...valid.map((bounds) => bounds.x + bounds.width));
  const bottom = Math.max(...valid.map((bounds) => bounds.y + bounds.height));
  return { x: round(left), y: round(top), width: round(right - left), height: round(bottom - top) };
}
