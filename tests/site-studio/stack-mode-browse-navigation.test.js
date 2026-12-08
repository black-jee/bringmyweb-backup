import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const workspace = readFileSync(new URL("../../src/site-studio/editor/StackModeDirectWorkspace.jsx", import.meta.url), "utf8");
const styles = readFileSync(new URL("../../src/site-studio/editor/stack-mode-direct.css", import.meta.url), "utf8");
const carouselManagerStyles = readFileSync(new URL("../../src/site-studio/editor/stack-mode-carousel-manager.css", import.meta.url), "utf8");

test("Stack Mode Back navigation closes nested browsing surfaces before returning to Easy Editing", () => {
  for (const expected of [
    'window.addEventListener("popstate", handlePopState)',
    "window.history.pushState",
    "if (current.selectedFormPreview)",
    "else if (current.formLibraryOpen)",
    "else if (current.carouselManagerOpen)",
    "else if (current.addSectionOpen)",
    "else if (current.selectedId)",
    "onCloseRef.current?.()"
  ]) assert.ok(workspace.includes(expected), "Missing Back-navigation behavior: " + expected);
  const historyHandler = workspace.slice(workspace.indexOf("// Keep Android/browser Back"), workspace.indexOf("  const openBioTool"));
  assert.match(historyHandler, /if\(isBio\)return undefined;/, "BioStudio must not register a second competing Back handler");
  assert.match(historyHandler, /return \(\) => window\.removeEventListener\("popstate", handlePopState\);\s*\}, \[isBio\]\);/, "the legacy handler must remain stable across UI changes and clean up on unmount");
  const bioNavigation = readFileSync(new URL("../../src/site-studio/packages/bio-studio/useBioPanelNavigation.js", import.meta.url), "utf8");
  assert.ok(bioNavigation.includes('window.addEventListener("popstate",pop)'));
  assert.ok(bioNavigation.includes('window.removeEventListener("popstate",pop)'));
  assert.ok(bioNavigation.includes('},[enabled,scope]);'));
});

test("the contextual close control returns to the page canvas", () => {
  assert.ok(workspace.includes('className="ss-direct-context-close" disabled={bioBusy} onClick={returnToPage}'));
  assert.ok(workspace.includes('setSelectedId("");'));
});

test("header editing hides the glass topbar overlay", () => {
  assert.ok(workspace.includes('data-editing-section={selectedSection?.type || "none"}'));
  assert.ok(styles.includes('.ss-direct-workspace[data-editing-section="header"] .ss-direct-topbar'));
  assert.ok(styles.includes("visibility: hidden"));
  assert.ok(styles.includes("pointer-events: none"));
});

test("hidden-section controls sit in reserved canvas space", () => {
  assert.ok(workspace.includes("ss-direct-workspace--has-hidden-sections"));
  assert.ok(styles.includes(".ss-direct-workspace--has-hidden-sections .ss-direct-canvas"));
  assert.ok(styles.includes("max-height: min(24dvh, 200px)"));
  assert.ok(styles.includes("padding-bottom: clamp(240px, 36vh, 320px)"));
});

test("browse canvas fits the mobile visual viewport and safe areas", () => {
  assert.ok(styles.includes("height: 100dvh"));
  assert.ok(styles.includes("max-height: min(49dvh, 440px)"));
  assert.ok(styles.includes("env(safe-area-inset-bottom)"));
  assert.ok(styles.includes("-webkit-overflow-scrolling: touch"));
});

test("hidden-section dock clears the bottom contextual editor toolbar", () => {
  assert.ok(styles.includes('.ss-direct-workspace[data-editing-section]:not([data-editing-section="none"]) .ss-direct-hidden-sections'));
  assert.ok(styles.includes('min(52dvh, 470px) + 14px'));
  assert.ok(styles.includes('min(49dvh, 440px) + 12px'));
  assert.ok(styles.includes('padding-bottom: calc(clamp(230px, 34dvh, 300px) + min(49dvh, 440px) + 24px)'));
});


test("the contextual panel stays inside the viewport with only one vertical scroll surface", () => {
  const bounded = styles.slice(styles.lastIndexOf("/* Bound the contextual surface"));
  assert.match(bounded, /\.ss-direct-context-menu\s*\{[^}]*max-height: min\(52dvh, 470px\);[^}]*overflow: auto;[^}]*overscroll-behavior: contain;/);
  assert.match(bounded, /\.ss-direct-context-menu \.ss-stack-carousel-manager\s*\{[^}]*max-height: none;[^}]*overflow: visible;/);
  assert.match(bounded, /max-height: min\(49dvh, 440px\)/);
});

test("carousel manager keeps its own readable field and control colours inside the dark panel", () => {
  assert.ok(!styles.includes(".ss-direct-context-menu .ss-stack-carousel-manager *{color:inherit}"));
  assert.ok(carouselManagerStyles.includes(".ss-stack-carousel-manager input,.ss-stack-carousel-manager textarea"));
  assert.ok(carouselManagerStyles.includes("color:#292538"));
  assert.ok(carouselManagerStyles.includes(".ss-stack-carousel-manager button"));
});
