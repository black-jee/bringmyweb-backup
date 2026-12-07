import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const packages = fileURLToPath(new URL("../../src/site-studio/packages/", import.meta.url));
function* stylesheets(directory) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) yield* stylesheets(path);
    else if (entry.isFile() && entry.name.endsWith(".css")) yield path;
  }
}
const remoteImport = /@import\s*(?:url\(\s*)?["']?(?:https?:)?\/\//i;

test("template stylesheets do not make authenticated workspace loading depend on an external CSS request", () => {
  const files = [...stylesheets(packages)];
  assert.ok(files.length > 10, "template CSS inventory unexpectedly empty");
  for (const file of files) {
    const css = readFileSync(file, "utf8");
    assert.doesNotMatch(css, remoteImport, file);
  }
});

test("retired Vibe Card retains its existing local font fallback", () => {
  const css = readFileSync(join(packages, "vibe-card", "vibe-card.css"), "utf8");
  assert.match(css, /font-family:Inter,system-ui,sans-serif/);
});
