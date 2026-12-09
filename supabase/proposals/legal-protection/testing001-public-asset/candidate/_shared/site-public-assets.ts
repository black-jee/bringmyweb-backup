const ASSET_ID = /^ast_[A-Za-z0-9_-]{8,80}$/;

export function collectReferencedAssetIds(document: unknown): Set<string> {
  const ids = new Set<string>();
  const visit = (value: unknown) => {
    if (Array.isArray(value)) {
      for (const item of value) visit(item);
      return;
    }
    if (!value || typeof value !== "object") return;
    for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
      if (/asset_?id$/i.test(key) && typeof child === "string" && ASSET_ID.test(child)) {
        ids.add(child);
      } else if (key === "treeJson" && typeof child === "string") {
        try { visit(JSON.parse(child)); } catch { /* Invalid imported trees cannot authorize asset reads. */ }
      } else {
        visit(child);
      }
    }
  };
  visit(document);
  return ids;
}
