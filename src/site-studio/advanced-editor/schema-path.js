export function readSchemaPath(schema, path) {
  if (!schema || typeof path !== "string" || !path) return null;
  return path.split(".").reduce((current, key) => {
    if (!current || typeof current !== "object") return null;
    if (key.startsWith("@")) return current.items || null;
    return current.properties?.[key] || null;
  }, schema);
}


export function resolveCollectionSelectionKey(keys, preferredKey, isVisible = () => false) {
  if (!Array.isArray(keys) || keys.length === 0) return null;
  if (preferredKey && keys.includes(preferredKey) && isVisible(preferredKey)) return preferredKey;
  const visibleKey = keys.find((key) => isVisible(key));
  if (visibleKey) return visibleKey;
  if (preferredKey && keys.includes(preferredKey)) return preferredKey;
  return keys.find((key) => key !== "assetId") || keys[0];
}


export function resolveRenderedCollectionPath(requestedPath, renderedPaths) {
  if (typeof requestedPath !== "string" || !Array.isArray(renderedPaths)) return null;
  if (renderedPaths.includes(requestedPath)) return requestedPath;
  const match = /^(props\.[A-Za-z][A-Za-z0-9_]*\.@[A-Za-z0-9_-]{1,40}\.)[A-Za-z][A-Za-z0-9_]*$/.exec(requestedPath);
  if (!match) return null;
  return renderedPaths.find((path) => typeof path === "string" && path.startsWith(match[1])) || null;
}
