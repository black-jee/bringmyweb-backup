/**
 * Return customer-facing capability labels from the package's declared owner
 * features and the sections actually enabled in its starter document.
 * WhatsApp is labelled as an option because the owner must configure a number.
 */
export function resolveTemplateCapabilityLabels({ manifest, document } = {}) {
  const labels = [];
  if (manifest?.ownerDashboard?.contractVersion === 1 && manifest.ownerDashboard.type === "custom-enquiry") {
    labels.push(manifest.ownerDashboard.title || "Owner dashboard");
  }
  if (manifest?.showcase?.contractVersion === 1 &&
      Array.isArray(manifest.showcase.actions) &&
      manifest.showcase.actions.some((action) => action?.type === "whatsapp")) {
    labels.push("WhatsApp CTA option");
  }

  const enabledTypes = new Set(
    (Array.isArray(document?.sections) ? document.sections : [])
      .filter((section) => section && section.enabled !== false)
      .map((section) => section.type)
  );
  if (enabledTypes.has("enquiry_form")) labels.push("Website enquiry form");
  if (enabledTypes.has("gallery")) labels.push("Photo gallery");
  if (enabledTypes.has("projects")) labels.push("Project portfolio");
  if (enabledTypes.has("imported_page")) labels.push("Imported website");

  return labels.slice(0, 3);
}
