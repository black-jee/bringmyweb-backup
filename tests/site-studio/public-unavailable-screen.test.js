import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const workspace = await readFile(
  new URL("../../src/site-studio/SiteStudioWorkspace.jsx", import.meta.url),
  "utf8",
);
const styles = await readFile(
  new URL("../../src/site-studio/site-studio-app.css", import.meta.url),
  "utf8",
);

test("public resolver presents a neutral unavailable state without exposing private account data", () => {
  const start = workspace.indexOf("function SiteStudioPublicPage");
  const end = workspace.indexOf("class AdvancedEditorErrorBoundary", start);
  assert.ok(start >= 0 && end > start, "public site resolver component exists");
  const component = workspace.slice(start, end);
  assert.match(component, /This website is currently unavailable/);
  assert.match(component, /may have been unpublished or its publishing access may have ended/);
  assert.match(component, /Are you the website owner\? Open your workspace/);
  assert.match(component, /href="\/studio"/);
  assert.doesNotMatch(component, /setError\(requestError\.message\)/);
  assert.doesNotMatch(component, /setError\(reason\.message/);
  assert.doesNotMatch(component, /owner_user_id|site_drafts|billing_status|trial_ends_at/);
});

test("public unavailable screen has responsive styled recovery actions", () => {
  assert.match(styles, /\.studio-public-unavailable\s*\{/);
  assert.match(styles, /\.studio-public-unavailable__actions/);
  assert.match(styles, /@media\s*\(max-width:\s*560px\)/);
});
