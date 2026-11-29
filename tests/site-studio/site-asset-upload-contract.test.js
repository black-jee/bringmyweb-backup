import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const workspace = await readFile(
  new URL("../../src/site-studio/SiteStudioWorkspace.jsx", import.meta.url),
  "utf8"
);
const edge = await readFile(
  new URL("../../supabase/functions/site-public-asset/index.ts", import.meta.url),
  "utf8"
);

test("browser upload limit never exceeds the public proxy's 3 MiB ceiling", () => {
  assert.match(workspace, /const MAX_ASSET_UPLOAD_BYTES = 3 \* 1024 \* 1024/);
  assert.match(workspace, /file\.size < 1 \|\| file\.size > MAX_ASSET_UPLOAD_BYTES/);
  assert.match(edge, /const MAX_ASSET_BYTES = 3 \* 1024 \* 1024/);
});

test("browser upload accepts only the image MIME allowlist and uses insert-only object creation", () => {
  assert.match(workspace, /\["image\/jpeg", "image\/png", "image\/webp", "image\/avif"\]/);
  assert.match(workspace, /upsert: false/);
});
