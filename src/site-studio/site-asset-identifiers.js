export function collectSiteAssetIds(document) {
  const ids = new Set();
  const visit = (value) => {
    if (Array.isArray(value)) { value.forEach(visit); return; }
    if (!value || typeof value !== "object") return;
    for (const [key, child] of Object.entries(value)) {
      if (/asset_?id$/i.test(key) && typeof child === "string" && child) ids.add(child);
      else if (key === "treeJson" && typeof child === "string") {
        try { visit(JSON.parse(child)); } catch { /* Invalid imported trees are ignored by asset discovery. */ }
      } else visit(child);
    }
  };
  visit(document);
  return [...ids];
}
