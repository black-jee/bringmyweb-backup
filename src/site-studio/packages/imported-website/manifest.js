const text = (maxLength = 1500000) => ({ type: "string", maxLength });
const object = (properties) => ({ type: "object", properties, required: Object.keys(properties), additionalProperties: false });
export const IMPORTED_WEBSITE_MANIFEST = Object.freeze({
  packageId: "tpl_imported_website_v1",
  packageVersion: "1.0.0",
  documentSchemaVersion: 1,
  rendererCompatibility: { minimum: "1.0.0" },
  manifestFormatVersion: 1,
  showcase: {
    "contractVersion": 1,
    "slides": [
      {
        "sectionType": "imported_page",
        "label": "Website"
      }
    ],
    "actions": []
  },
  professionalEditing: { contractVersion: 1, capabilities: { sectionOrdering: true, sectionVisibility: true, elementSelection: true, elementGeometry: "read-only" } },
  themeTokens: {},
  assetPurposes: ["imported-image", "imported-video"],
  registration: { maxFields: 8, fieldTypes: ["text", "email", "number", "tel", "date", "textarea", "select"] },
  sections: [{
    type: "imported_page",
    required: true,
    singleton: true,
    propsSchema: object({ title: text(180), treeJson: text(1500000), cssSource: text(1000000) }),
    defaultProps: { title: "Imported website", treeJson: "{\"type\":\"element\",\"id\":\"root\",\"tag\":\"main\",\"attributes\":{},\"children\":[]}", cssSource: "" },
    editor: [
      { id: "page_title", path: "props.title", control: "text" },
      { id: "page_tree", path: "props.treeJson", control: "textarea" },
      { id: "page_css", path: "props.cssSource", control: "textarea" }
    ]
  }]
});