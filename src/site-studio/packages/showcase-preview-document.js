const safeFontStylesheet = (value) => typeof value === "string" && value.startsWith("https://fonts.googleapis.com/css2?")
  ? '<link rel="stylesheet" href="' + value.replace(/["<>]/g, "") + '">'
  : "";

function scriptValue(value) {
  return JSON.stringify(String(value || "")).replace(/</g, "\\u003c").replace(/>/g, "\\u003e").replace(/&/g, "\\u0026");
}

/**
 * Build an isolated, read-only preview document focused on one real section.
 * The supplied markup must come from the registered package renderer and the
 * section type must come from resolveTemplateShowcase().
 */
export function buildShowcaseSectionPreviewDocument({ markup, packageStyles, fontStylesheet, sectionType } = {}) {
  const safeMarkup = typeof markup === "string" ? markup : "";
  const safeStyles = typeof packageStyles === "string" ? packageStyles : "";
  const type = typeof sectionType === "string" ? sectionType : "";
  const focusScript = type ? `<script>
(() => {
  const sectionType = ${scriptValue(type)};
  const notify = (type) => {
    try { window.parent.postMessage({ type, sectionType }, "*"); } catch {}
  };
  const focus = () => {
    const target = Array.from(document.querySelectorAll("[data-av-section-type]"))
      .find((node) => node.getAttribute("data-av-section-type") === sectionType)
      || document.getElementById("sec_" + sectionType);
    if (!target) {
      notify("site-studio-showcase-missing");
      return;
    }
    const top = target.getBoundingClientRect().top + window.scrollY;
    window.scrollTo(0, Math.max(0, top));
    requestAnimationFrame(() => requestAnimationFrame(() => notify("site-studio-showcase-ready")));
  };
  window.addEventListener("load", () => {
    const fonts = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
    fonts.then(focus).catch(() => notify("site-studio-showcase-missing"));
  }, { once: true });
})();
</script>` : "";
  // Only approved local sample fallbacks may replace failed stock images.
  const sampleFallbackScript = `<script>
document.addEventListener("error", (event) => {
  const image = event.target;
  if (image?.tagName !== "IMG") return;
  const fallback = image.getAttribute("data-sample-fallback");
  if (["/sample-content/shop-product.svg","/sample-content/shop-service.svg","/sample-content/study.svg","/sample-content/mentor.svg"].includes(fallback) && image.getAttribute("src") !== fallback) image.src = fallback;
}, true);
</script>`;
  return '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=1440, initial-scale=1"><meta name="referrer" content="no-referrer"><link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>'
    + safeFontStylesheet(fontStylesheet)
    + '<style>html,body{margin:0;width:1440px;min-height:1100px;overflow-x:hidden;overflow-y:auto}body{padding:0;background:#fff}</style><style>'
    + safeStyles + '</style>' + sampleFallbackScript + '</head><body>' + safeMarkup + focusScript + '</body></html>';
}
