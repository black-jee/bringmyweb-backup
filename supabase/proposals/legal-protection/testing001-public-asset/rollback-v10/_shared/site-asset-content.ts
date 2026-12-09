const ALLOWED_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/avif"]);

function ascii(bytes: Uint8Array, start: number, end: number): string {
  return String.fromCharCode(...bytes.slice(start, end));
}

export function matchesAllowedImageSignature(bytes: Uint8Array, contentType: string): boolean {
  const type = contentType.toLowerCase().split(";")[0].trim();
  if (!ALLOWED_IMAGE_TYPES.has(type)) return false;

  if (type === "image/jpeg") {
    return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  }
  if (type === "image/png") {
    return bytes.length >= 8
      && bytes[0] === 0x89 && ascii(bytes, 1, 4) === "PNG"
      && bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a;
  }
  if (type === "image/webp") {
    return bytes.length >= 12 && ascii(bytes, 0, 4) === "RIFF" && ascii(bytes, 8, 12) === "WEBP";
  }
  if (type === "image/avif") {
    if (bytes.length < 16 || ascii(bytes, 4, 8) !== "ftyp") return false;
    // ISO-BMFF brands are four-byte values; accept AVIF/AVIS as the major or
    // compatible brand in the initial file-type box.
    const boxEnd = Math.min(bytes.length, 32);
    for (let offset = 8; offset + 4 <= boxEnd; offset += 4) {
      const brand = ascii(bytes, offset, offset + 4);
      if (brand === "avif" || brand === "avis") return true;
    }
    return false;
  }
  return false;
}
