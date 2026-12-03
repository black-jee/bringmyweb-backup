import { assertEquals } from "jsr:@std/assert@1.0.14";
import { matchesAllowedImageSignature } from "../_shared/site-asset-content.ts";

Deno.test("accepts JPEG, PNG, WebP and AVIF signatures when MIME matches", () => {
  assertEquals(matchesAllowedImageSignature(new Uint8Array([0xff, 0xd8, 0xff, 0x00]), "image/jpeg"), true);
  assertEquals(matchesAllowedImageSignature(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), "image/png"), true);
  assertEquals(matchesAllowedImageSignature(new TextEncoder().encode("RIFFxxxxWEBP"), "image/webp"), true);
  assertEquals(matchesAllowedImageSignature(new TextEncoder().encode("xxxxftypavifxxxx"), "image/avif"), true);
  assertEquals(matchesAllowedImageSignature(new TextEncoder().encode("xxxxftypavisxxxx"), "image/avif"), true);
});

Deno.test("rejects spoofed MIME, SVG/HTML payloads, truncated files and unsupported types", () => {
  const html = new TextEncoder().encode("<svg xmlns='http://www.w3.org/2000/svg'></svg>");
  assertEquals(matchesAllowedImageSignature(html, "image/jpeg"), false);
  assertEquals(matchesAllowedImageSignature(html, "image/png"), false);
  assertEquals(matchesAllowedImageSignature(new Uint8Array([0xff, 0xd8]), "image/jpeg"), false);
  assertEquals(matchesAllowedImageSignature(new TextEncoder().encode("RIFFxxxxWAVE"), "image/webp"), false);
  assertEquals(matchesAllowedImageSignature(new TextEncoder().encode("xxxxftypheicxxxx"), "image/avif"), false);
  assertEquals(matchesAllowedImageSignature(new Uint8Array([0xff, 0xd8, 0xff]), "image/svg+xml"), false);
});
