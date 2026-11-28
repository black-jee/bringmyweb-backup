import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const workspacePath = new URL("../../src/site-studio/SiteStudioWorkspace.jsx", import.meta.url);
const cssPath = new URL("../../src/site-studio/site-studio-lavender-refresh.css", import.meta.url);

test("private Enquiries inbox distinguishes loading, request failure, populated and genuinely empty states", async () => {
  const source = await readFile(workspacePath, "utf8");
  const start = source.indexOf('if (screen === "inbox" && inboxSite)');
  assert.notEqual(start, -1, "private Enquiries route should remain present");
  const end = source.indexOf('if (screen === "editor-mode"', start);
  const route = source.slice(start, end);
  assert.match(route, /inboxLoading \? <div className="studio-inbox-loading"/);
  assert.match(route, /: error \? <div className="studio-empty studio-inbox-error" role="alert">/);
  assert.match(route, /<h2>Couldn't load enquiries<\/h2>/);
  assert.match(route, /onClick=\{\(\) => void openEnquiries\(inboxSite\)\}>Try again<\/button>/);
  assert.match(route, /: visibleEnquiries\.length \? <div className="studio-enquiry-list">/);
  assert.match(route, /<h2>No enquiries yet<\/h2>/);
  const queryStart = source.indexOf("const openEnquiries = async (site)");
  const queryEnd = source.indexOf("const exitEditor =", queryStart);
  const query = source.slice(queryStart, queryEnd);
  assert.match(query, /\.eq\("project_id", site\.id\)[\s\S]*\.eq\("owner_user_id", user\.id\)/);
  assert.match(source, /const inboxRequestRef = React\.useRef\(0\)/);
  assert.match(query, /const requestId = \+\+inboxRequestRef\.current/);
  assert.match(query, /if \(requestId === inboxRequestRef\.current\) setEnquiries/);
  assert.match(query, /if \(requestId === inboxRequestRef\.current\) setInboxLoading\(false\)/);
  assert.match(query, /setInboxSite\(site\); setInboxPackageId\("".*setScreen\("inbox"\); setInboxLoading\(true\); setError\("".*setEnquiries\(\[\]\)/);
});

test("Enquiries retry action and contact links keep 44px minimum touch targets", async () => {
  const css = await readFile(cssPath, "utf8");
  const appCss = await readFile(new URL("../../src/site-studio/site-studio-app.css", import.meta.url), "utf8");
  assert.match(css, /\.studio-inbox-page \.studio-inbox-error \.studio-secondary\{min-height:44px\}/);
  assert.match(appCss, /\.studio-inbox-page \.studio-enquiry-contact a\{min-height:44px/);
});
