const hasOwn = (value, key) => Object.prototype.hasOwnProperty.call(value || {}, key);

function readPath(value, path) {
  return String(path || "").split(".").reduce((current, key) => current && hasOwn(current, key) ? current[key] : undefined, value);
}

function sectionLabel(type) {
  return String(type || "").replace(/_/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

/**
 * Resolve preview slides and actions from the installed package contract and
 * the actual saved website document. Never invent a section or infer a feature
 * from a template name.
 */
export function resolveTemplateShowcase({ manifest, document } = {}) {
  const contract = manifest?.showcase;
  if (!contract || contract.contractVersion !== 1 || !Array.isArray(contract.slides)) {
    return { slides: [], actions: [] };
  }

  const sections = Array.isArray(document?.sections) ? document.sections : [];
  const byType = new Map(sections.filter((section) => section && typeof section === "object").map((section) => [section.type, section]));

  const slides = contract.slides.flatMap((definition) => {
    const section = byType.get(definition.sectionType);
    if (!section || section.enabled === false) return [];
    return [{
      id: section.id,
      type: section.type,
      label: definition.label || sectionLabel(section.type),
      section
    }];
  });

  const actions = (Array.isArray(contract.actions) ? contract.actions : []).flatMap((definition) => {
    const section = byType.get(definition.sectionType);
    if (!section || section.enabled === false) return [];

    if (definition.type === "whatsapp") {
      const rawNumber = readPath(section, definition.numberPath);
      const normalizedNumber = typeof rawNumber === "string" ? rawNumber.trim() : "";
      const allowedNumberCharacters = "0123456789+ ().-";
      if (!normalizedNumber || [...normalizedNumber].some((character) => !allowedNumberCharacters.includes(character))) return [];
      const number = [...normalizedNumber].filter((character) => character >= "0" && character <= "9").join("");
      if (number.length < 8 || number.length > 15) return [];
      const rawLabel = definition.labelPath ? readPath(section, definition.labelPath) : "";
      const rawMessage = definition.messagePath ? readPath(section, definition.messagePath) : "";
      const label = typeof rawLabel === "string" && rawLabel.trim() ? rawLabel.trim() : "WhatsApp";
      const message = typeof rawMessage === "string" ? rawMessage.trim() : "";
      return [{
        type: "whatsapp",
        sectionId: section.id,
        label,
        number,
        message,
        href: "https://wa.me/" + number + (message ? "?text=" + encodeURIComponent(message) : "")
      }];
    }
    return [];
  });

  return { slides, actions };
}
