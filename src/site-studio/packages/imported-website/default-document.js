import { IMPORTED_WEBSITE_MANIFEST } from "./manifest.js";
export const IMPORTED_WEBSITE_DEFAULT_DOCUMENT = Object.freeze({
  site: { title: "Imported website", description: "A website imported into Site Studio." },
  sections: [{ id: "sec_imported_page", type: "imported_page", enabled: true, props: { ...IMPORTED_WEBSITE_MANIFEST.sections[0].defaultProps } }],
  registration: { fields: [] },
  metadata: { locale: "en-IN", importedSource: true }
});