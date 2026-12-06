// Client-side optimization only. Server-side type, ownership and quota checks remain mandatory.
export const IMAGE_TARGET_BYTES = 150 * 1024;
export const IMAGE_MAX_DIMENSION = 1280;
export const IMAGE_SOURCE_LIMIT = 20 * 1024 * 1024;
export const IMAGE_ALLOWED_TYPES = Object.freeze(["image/jpeg", "image/png", "image/webp", "image/avif"]);

export function imageDimensions(width, height, limit = IMAGE_MAX_DIMENSION) {
  if (![width, height, limit].every(n => Number.isSafeInteger(n) && n > 0)) throw new Error("Invalid image dimensions.");
  const scale = Math.min(1, limit / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

export async function optimizeSiteImage(file, { maxBytes = 3 * 1024 * 1024 } = {}) {
  if (!file || !IMAGE_ALLOWED_TYPES.includes(file.type)) throw new Error("Choose a JPG, PNG, WebP or AVIF image.");
  if (!Number.isSafeInteger(file.size) || file.size < 1 || file.size > IMAGE_SOURCE_LIMIT) throw new Error("Choose an image smaller than 20 MiB.");
  // Do not decode small files unnecessarily. Existing server signature checks still apply.
  if (file.size <= IMAGE_TARGET_BYTES) return file;
  let bitmap;
  try {
    bitmap = await createImageBitmap(file);
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d", { alpha: true });
    if (!context) throw new Error("Image optimization unavailable.");
    let best = file;
    for (const limit of [1280, 960, 720]) {
      const size = imageDimensions(bitmap.width, bitmap.height, limit);
      canvas.width = size.width;
      canvas.height = size.height;
      context.clearRect(0, 0, size.width, size.height);
      context.drawImage(bitmap, 0, 0, size.width, size.height);
      for (const quality of [0.82, 0.68, 0.55]) {
        const blob = await new Promise(resolve => canvas.toBlob(resolve, "image/webp", quality));
        if (!blob || blob.type !== "image/webp" || !blob.size) continue;
        if (blob.size < best.size) best = blob;
        if (best.size <= IMAGE_TARGET_BYTES) return best;
      }
    }
    if (best.size <= maxBytes) return best;
  } catch {
    // Older browsers may lack WebP encoding or bitmap decoding. Safe original fallback.
    if (file.size <= maxBytes) return file;
  } finally {
    bitmap?.close();
  }
  throw new Error("This image is too large after optimization. Choose a smaller photo.");
}
