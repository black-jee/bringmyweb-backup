export const SIMPLE_EDITOR_COLLECTION_FIXTURE = Object.freeze({
  packageId: "fixture_simple_collection_v1",
  packageVersion: "1.0.0",
  documentSchemaVersion: 1,
  rendererCompatibility: { minimum: "1.0.0" },
  manifestFormatVersion: 1,
  themeTokens: {},
  assetPurposes: [],
  registration: { maxFields: 0, fieldTypes: [] },
  professionalEditing: {
    contractVersion: 1,
    capabilities: {
      sectionOrdering: true,
      sectionVisibility: true,
      elementSelection: true,
      elementGeometry: "read-only"
    }
  },
  simpleEditing: {
    contractVersion: 1,
    capabilities: { sectionOrdering: true },
    sections: [{ sectionType: "links", label: "Your links", description: "Manage your website links" }],
    rendererBindings: [
      { sectionType: "links", fieldId: "links", path: "props.items.@{itemId}.title" },
      { sectionType: "links", fieldId: "links", path: "props.items.@{itemId}.url" },
      { sectionType: "links", fieldId: "links", path: "props.items.@{itemId}.enabled" }
    ],
    extensions: []
  },
  sections: [{
    type: "links",
    required: false,
    singleton: true,
    propsSchema: {
      type: "object",
      properties: {
        items: {
          type: "array",
          minItems: 0,
          maxItems: 5,
          items: {
            type: "object",
            properties: {
              id: { type: "string", minLength: 1, maxLength: 40 },
              title: { type: "string", minLength: 1, maxLength: 60 },
              url: { type: "string", maxLength: 500 },
              enabled: { type: "boolean" }
            },
            required: ["id", "title", "url", "enabled"],
            additionalProperties: false
          }
        }
      },
      required: ["items"],
      additionalProperties: false
    },
    defaultProps: {
      items: [{ id: "link_1", title: "My website", url: "https://example.com", enabled: true }]
    },
    editor: [{
      id: "links",
      path: "props.items",
      control: "collection",
      label: "Your links",
      collection: {
        itemLabel: "link",
        titleField: "title",
        idKey: "id",
        minItems: 0,
        maxItems: 5,
        itemDefaults: { title: "New link", url: "https://example.com", enabled: true },
        itemFields: [
          { id: "title", path: "title", label: "Link title", control: "text", maxLength: 60 },
          { id: "url", path: "url", label: "Website address", control: "text", maxLength: 500 },
          { id: "enabled", path: "enabled", label: "Show this link", control: "toggle" }
        ]
      }
    }]
  }]
});

export const SIMPLE_EDITOR_COLLECTION_FIXTURE_DOCUMENT = {
  site: { name: "Collection fixture" },
  sections: [{
    id: "sec_links",
    type: "links",
    enabled: true,
    props: {
      items: [{ id: "link_1", title: "My website", url: "https://example.com", enabled: true }]
    }
  }],
  registration: {}
};
