const isValidSelection = (item) =>
  item && typeof item.sectionId === "string" && item.sectionId.length > 0 &&
  typeof item.path === "string" && item.path.startsWith("props.");

export function updateCanvasSelection(current, candidate, additive = false) {
  if (!isValidSelection(candidate)) return [];
  if (!additive || !Array.isArray(current)) return [candidate];

  const sameSection = current.filter((item) => isValidSelection(item) && item.sectionId === candidate.sectionId);
  const exists = sameSection.some((item) => item.path === candidate.path);
  if (!exists) return [...sameSection, candidate];
  return sameSection.filter((item) => item.path !== candidate.path);
}
