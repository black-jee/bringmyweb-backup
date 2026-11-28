import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const checks = [
  ["the active app entry mounts only Site Studio", () => {
    const entry = read("../src/main.jsx");
    return entry.includes('import("./site-studio/SiteStudioApp.jsx")')
      && entry.includes('import("./site-studio/SiteStudioPublicApp.jsx")')
      && entry.includes("root.render(<App />)")
      && !/CompanyHome|OwnerPanel|KingLoginPanel|OrganizerWorkspace/.test(entry);
  }],
  ["Site Studio design tokens are scoped to the Site Studio root", () => {
    const css = read("../src/site-studio/site-studio-app.css");
    return /^\.studio-app\s*\{--studio-ink:/m.test(css) && !/^:root\s*\{--studio-ink:/m.test(css);
  }],
  ["authentication styles are isolated to Site Studio auth classes", () => {
    const css = read("../src/site-studio/auth/site-studio-auth.css");
    return css.includes(".studio-auth-page") && !/^body\s*\{|^:root\s*\{/m.test(css);
  }],
  ["Serene template tokens are scoped to the Serene renderer root", () => {
    const css = read("../src/site-studio/packages/serene-studio/theme.css");
    return /^\.serene-studio\s*\{/m.test(css) && !/^:root\s*\{/m.test(css);
  }],
  ["Familiar Flow controls do not leak into customer website canvases", () => {
    const css = read("../src/site-studio/familiar-flow-system.css");
    const workspace = read("../src/site-studio/SiteStudioWorkspace.jsx");
    const advanced = read("../src/site-studio/advanced-editor/AdvancedVisualEditor.jsx");
    const professional = read("../src/site-studio/professional-editor/ProfessionalEditorWorkspace.jsx");
    const boundaries = [".av-rendered-site *", ".professional-canvas-frame *", ".studio-template-preview-frame *", ".studio-customer-site-renderer *"];
    return boundaries.every((boundary) => css.includes(":not(" + boundary + ")"))
      && workspace.includes('className="studio-customer-site-renderer"')
      && advanced.includes('"av-rendered-site"')
      && professional.includes('className="professional-canvas-frame"');
  }],
  ["both registered template renderers own their visual root", () => {
    const serene = read("../src/site-studio/renderer/SereneStudioRenderer.jsx");
    const solstice = read("../src/site-studio/renderer/SolsticeRoasteryRenderer.jsx");
    return serene.includes('className="serene-studio"')
      && solstice.includes('className="solstice-roastery"');
  }],
  ["Familiar Flow editor chrome does not style customer renderer roots", () => {
    const css = read("../src/site-studio/familiar-flow-editors.css");
    const forbiddenRoots = [
      ".serene-studio{", ".solstice-roastery{", ".bhavishya-residences{",
      ".maison-velour{", ".lumen-folio{", ".imported-website{", ".av-rendered-site{"
    ];
    return forbiddenRoots.every((selector) => !css.includes(selector))
      && !/\\.professional-canvas-frame\\s+[.#]/.test(css)
      && !/\\.ss-editor-preview\\s+\\.(?:serene-studio|solstice-roastery|bhavishya-residences|maison-velour|lumen-folio)/.test(css)
      && css.includes(".av-rendered-site [data-av-selected=true]");
  }],
];

let failed = 0;
for (const [name, run] of checks) {
  let passed = false;
  try { passed = Boolean(run()); } catch { passed = false; }
  console.log(`${passed ? "PASS" : "FAIL"} ${name}`);
  if (!passed) failed += 1;
}
if (failed) {
  console.error(`${failed} Site Studio theme-isolation release check(s) failed.`);
  process.exitCode = 1;
} else {
  console.log(`All ${checks.length} Site Studio theme-isolation release checks passed.`);
}
