// Compatibility export kept in sync with the package's canonical strict JSON schema.
export const LUMEN_FOLIO_MANIFEST = Object.freeze({
  "packageId": "tpl_lumen_folio_v1",
  "packageVersion": "1.0.0",
  "documentSchemaVersion": 1,
  "rendererCompatibility": {
    "minimum": "1.0.0"
  },
  "manifestFormatVersion": 1,
  "showcase": {
    "contractVersion": 1,
    "slides": [
      {
        "sectionType": "hero",
        "label": "Home"
      },
      {
        "sectionType": "projects",
        "label": "Projects"
      },
      {
        "sectionType": "services",
        "label": "Services"
      },
      {
        "sectionType": "stats",
        "label": "Highlights"
      },
      {
        "sectionType": "contact",
        "label": "Contact"
      }
    ],
    "actions": [
      {
        "type": "whatsapp",
        "sectionType": "contact",
        "numberPath": "props.whatsappNumber",
        "labelPath": "props.whatsappLabel",
        "messagePath": "props.whatsappMessage"
      }
    ]
  },
  "professionalEditing": {
    "contractVersion": 1,
    "capabilities": {
      "sectionOrdering": true,
      "sectionVisibility": true,
      "elementSelection": true,
      "elementGeometry": "read-only"
    }
  },
  "themeTokens": {
    "canvas": "#FAF9F6",
    "ink": "#18181B",
    "border": "#E4E4E7",
    "accent": "#3B5BDB",
    "muted": "#71717A",
    "surface": "#FFFFFF",
    "displayFont": "Plus Jakarta Sans",
    "bodyFont": "Inter"
  },
  "assetPurposes": [
    "logo",
    "project",
    "template-preview"
  ],
  "registration": {
    "maxFields": 8,
    "fieldTypes": [
      "text",
      "email",
      "number",
      "tel",
      "date",
      "textarea",
      "select"
    ]
  },
  "sections": [
    {
      "type": "header",
      "required": true,
      "singleton": true,
      "propsSchema": {
        "type": "object",
        "properties": {
          "backgroundColor": {
            "type": "string",
            "pattern": "^#[0-9a-fA-F]{6}$"
          },
          "brandName": {
            "type": "string",
            "minLength": 1,
            "maxLength": 100
          },
          "brandHref": {
            "type": "string",
            "minLength": 0,
            "maxLength": 500
          },
          "workLabel": {
            "type": "string",
            "minLength": 0,
            "maxLength": 40
          },
          "workHref": {
            "type": "string",
            "minLength": 0,
            "maxLength": 500
          },
          "servicesLabel": {
            "type": "string",
            "minLength": 0,
            "maxLength": 40
          },
          "servicesHref": {
            "type": "string",
            "minLength": 0,
            "maxLength": 500
          },
          "contactLabel": {
            "type": "string",
            "minLength": 0,
            "maxLength": 40
          },
          "contactHref": {
            "type": "string",
            "minLength": 0,
            "maxLength": 500
          },
          "ctaLabel": {
            "type": "string",
            "minLength": 0,
            "maxLength": 60
          },
          "ctaHref": {
            "type": "string",
            "minLength": 0,
            "maxLength": 500
          }
        },
        "required": [],
        "additionalProperties": false
      },
      "defaultProps": {},
      "editor": [
        {
          "id": "section_background",
          "path": "props.backgroundColor",
          "control": "theme-token",
          "label": "Section background"
        },
        {
          "id": "brand_name",
          "path": "props.brandName",
          "control": "text",
          "label": "Creator / studio name"
        },
        {
          "id": "brand_link",
          "path": "props.brandHref",
          "control": "link",
          "label": "Brand / home destination"
        },
        {
          "id": "work_label",
          "path": "props.workLabel",
          "control": "text",
          "label": "Work navigation label"
        },
        {
          "id": "work_link",
          "path": "props.workHref",
          "control": "link",
          "label": "Work navigation destination"
        },
        {
          "id": "services_label",
          "path": "props.servicesLabel",
          "control": "text",
          "label": "Services navigation label"
        },
        {
          "id": "services_link",
          "path": "props.servicesHref",
          "control": "link",
          "label": "Services navigation destination"
        },
        {
          "id": "contact_label",
          "path": "props.contactLabel",
          "control": "text",
          "label": "Contact navigation label"
        },
        {
          "id": "contact_link",
          "path": "props.contactHref",
          "control": "link",
          "label": "Contact navigation destination"
        },
        {
          "id": "header_cta",
          "path": "props.ctaLabel",
          "control": "text",
          "label": "Header button label"
        },
        {
          "id": "header_cta_link",
          "path": "props.ctaHref",
          "control": "link",
          "label": "Header button destination"
        }
      ]
    },
    {
      "type": "hero",
      "required": true,
      "singleton": true,
      "propsSchema": {
        "type": "object",
        "properties": {
          "backgroundColor": {
            "type": "string",
            "pattern": "^#[0-9a-fA-F]{6}$"
          },
          "availabilityText": {
            "type": "string",
            "minLength": 0,
            "maxLength": 100
          },
          "headlineLine1": {
            "type": "string",
            "minLength": 1,
            "maxLength": 140
          },
          "headlineLine2": {
            "type": "string",
            "minLength": 0,
            "maxLength": 140
          },
          "bio": {
            "type": "string",
            "minLength": 0,
            "maxLength": 1000
          },
          "primaryCtaLabel": {
            "type": "string",
            "minLength": 1,
            "maxLength": 80
          },
          "primaryCtaHref": {
            "type": "string",
            "minLength": 0,
            "maxLength": 500
          },
          "email": {
            "type": "string",
            "minLength": 0,
            "maxLength": 254
          },
          "copyEmailLabel": {
            "type": "string",
            "minLength": 0,
            "maxLength": 60
          }
        },
        "required": [],
        "additionalProperties": false
      },
      "defaultProps": {},
      "editor": [
        {
          "id": "section_background",
          "path": "props.backgroundColor",
          "control": "theme-token",
          "label": "Section background"
        },
        {
          "id": "availability",
          "path": "props.availabilityText",
          "control": "text",
          "label": "Availability badge"
        },
        {
          "id": "headline_line_1",
          "path": "props.headlineLine1",
          "control": "textarea",
          "label": "Headline line 1"
        },
        {
          "id": "headline_line_2",
          "path": "props.headlineLine2",
          "control": "textarea",
          "label": "Headline line 2"
        },
        {
          "id": "bio",
          "path": "props.bio",
          "control": "textarea",
          "label": "Introduction"
        },
        {
          "id": "primary_cta",
          "path": "props.primaryCtaLabel",
          "control": "text",
          "label": "Primary button label"
        },
        {
          "id": "primary_cta_link",
          "path": "props.primaryCtaHref",
          "control": "link",
          "label": "Primary button destination"
        },
        {
          "id": "email",
          "path": "props.email",
          "control": "text",
          "label": "Copy-email address"
        },
        {
          "id": "copy_email_label",
          "path": "props.copyEmailLabel",
          "control": "text",
          "label": "Copy-email button label"
        }
      ]
    },
    {
      "type": "projects",
      "required": false,
      "singleton": true,
      "propsSchema": {
        "type": "object",
        "properties": {
          "backgroundColor": {
            "type": "string",
            "pattern": "^#[0-9a-fA-F]{6}$"
          },
          "eyebrow": {
            "type": "string",
            "minLength": 0,
            "maxLength": 80
          },
          "title": {
            "type": "string",
            "minLength": 1,
            "maxLength": 180
          },
          "countLabel": {
            "type": "string",
            "minLength": 0,
            "maxLength": 30
          },
          "items": {
            "type": "array",
            "items": {
              "type": "object",
              "properties": {
                "id": {
                  "type": "string",
                  "minLength": 1,
                  "maxLength": 40
                },
                "category": {
                  "type": "string",
                  "minLength": 0,
                  "maxLength": 100
                },
                "title": {
                  "type": "string",
                  "minLength": 1,
                  "maxLength": 140
                },
                "description": {
                  "type": "string",
                  "minLength": 0,
                  "maxLength": 900
                },
                "url": {
                  "type": "string",
                  "minLength": 0,
                  "maxLength": 500
                },
                "assetId": {
                  "type": "string",
                  "minLength": 0,
                  "maxLength": 68
                },
                "imageAlt": {
                  "type": "string",
                  "minLength": 0,
                  "maxLength": 180
                },
                "imagePosition": {
                  "type": "string",
                  "enum": [
                    "center",
                    "top",
                    "bottom",
                    "left",
                    "right"
                  ]
                },
                "artworkVariant": {
                  "type": "string",
                  "enum": [
                    "ledger",
                    "audio",
                    "film",
                    "systems"
                  ]
                }
              },
              "required": [
                "id"
              ],
              "additionalProperties": false
            },
            "minItems": 0,
            "maxItems": 6
          }
        },
        "required": [],
        "additionalProperties": false
      },
      "defaultProps": {},
      "editor": [
        {
          "id": "section_background",
          "path": "props.backgroundColor",
          "control": "theme-token",
          "label": "Section background"
        },
        {
          "id": "projects_eyebrow",
          "path": "props.eyebrow",
          "control": "text",
          "label": "Small section label"
        },
        {
          "id": "projects_title",
          "path": "props.title",
          "control": "textarea",
          "label": "Section heading"
        },
        {
          "id": "projects_count",
          "path": "props.countLabel",
          "control": "text",
          "label": "Project count label"
        },
        {
          "id": "projects_items",
          "path": "props.items",
          "control": "collection",
          "label": "Project",
          "collection": {
            "itemLabel": "Project",
            "titleField": "title",
            "idKey": "id",
            "minItems": 0,
            "maxItems": 6,
            "itemDefaults": {
              "category": "",
              "title": "",
              "description": "",
              "url": "",
              "assetId": "",
              "imageAlt": "",
              "imagePosition": "center",
              "artworkVariant": "ledger"
            },
            "itemFields": [
              {
                "id": "category",
                "path": "category",
                "label": "Category",
                "control": "text",
                "maxLength": 100
              },
              {
                "id": "title",
                "path": "title",
                "label": "Title",
                "control": "text",
                "maxLength": 140
              },
              {
                "id": "description",
                "path": "description",
                "label": "Description",
                "control": "textarea",
                "maxLength": 900
              },
              {
                "id": "url",
                "path": "url",
                "label": "Url",
                "control": "textarea",
                "maxLength": 500
              },
              {
                "id": "asset_id",
                "path": "assetId",
                "label": "Asset Id",
                "control": "image-asset",
                "maxLength": 68
              },
              {
                "id": "image_alt",
                "path": "imageAlt",
                "label": "Image Alt",
                "control": "text",
                "maxLength": 180
              },
              {
                "id": "image_position",
                "path": "imagePosition",
                "label": "Image Position",
                "control": "select",
                "options": [
                  "center",
                  "top",
                  "bottom",
                  "left",
                  "right"
                ]
              },
              {
                "id": "artwork_variant",
                "path": "artworkVariant",
                "label": "Artwork Variant",
                "control": "select",
                "options": [
                  "ledger",
                  "audio",
                  "film",
                  "systems"
                ]
              }
            ]
          }
        }
      ]
    },
    {
      "type": "services",
      "required": false,
      "singleton": true,
      "propsSchema": {
        "type": "object",
        "properties": {
          "backgroundColor": {
            "type": "string",
            "pattern": "^#[0-9a-fA-F]{6}$"
          },
          "eyebrow": {
            "type": "string",
            "minLength": 0,
            "maxLength": 80
          },
          "title": {
            "type": "string",
            "minLength": 1,
            "maxLength": 180
          },
          "items": {
            "type": "array",
            "items": {
              "type": "object",
              "properties": {
                "id": {
                  "type": "string",
                  "minLength": 1,
                  "maxLength": 40
                },
                "title": {
                  "type": "string",
                  "minLength": 1,
                  "maxLength": 140
                },
                "pointOne": {
                  "type": "string",
                  "minLength": 0,
                  "maxLength": 180
                },
                "pointTwo": {
                  "type": "string",
                  "minLength": 0,
                  "maxLength": 180
                },
                "pointThree": {
                  "type": "string",
                  "minLength": 0,
                  "maxLength": 180
                }
              },
              "required": [
                "id"
              ],
              "additionalProperties": false
            },
            "minItems": 0,
            "maxItems": 3
          }
        },
        "required": [],
        "additionalProperties": false
      },
      "defaultProps": {},
      "editor": [
        {
          "id": "section_background",
          "path": "props.backgroundColor",
          "control": "theme-token",
          "label": "Section background"
        },
        {
          "id": "services_eyebrow",
          "path": "props.eyebrow",
          "control": "text",
          "label": "Small section label"
        },
        {
          "id": "services_title",
          "path": "props.title",
          "control": "textarea",
          "label": "Section heading"
        },
        {
          "id": "services_items",
          "path": "props.items",
          "control": "collection",
          "label": "Service",
          "collection": {
            "itemLabel": "Service",
            "titleField": "title",
            "idKey": "id",
            "minItems": 0,
            "maxItems": 3,
            "itemDefaults": {
              "title": "",
              "pointOne": "",
              "pointTwo": "",
              "pointThree": ""
            },
            "itemFields": [
              {
                "id": "title",
                "path": "title",
                "label": "Title",
                "control": "text",
                "maxLength": 140
              },
              {
                "id": "point_one",
                "path": "pointOne",
                "label": "Point One",
                "control": "text",
                "maxLength": 180
              },
              {
                "id": "point_two",
                "path": "pointTwo",
                "label": "Point Two",
                "control": "text",
                "maxLength": 180
              },
              {
                "id": "point_three",
                "path": "pointThree",
                "label": "Point Three",
                "control": "text",
                "maxLength": 180
              }
            ]
          }
        }
      ]
    },
    {
      "type": "stats",
      "required": false,
      "singleton": true,
      "propsSchema": {
        "type": "object",
        "properties": {
          "backgroundColor": {
            "type": "string",
            "pattern": "^#[0-9a-fA-F]{6}$"
          },
          "items": {
            "type": "array",
            "items": {
              "type": "object",
              "properties": {
                "id": {
                  "type": "string",
                  "minLength": 1,
                  "maxLength": 40
                },
                "value": {
                  "type": "string",
                  "minLength": 0,
                  "maxLength": 80
                },
                "label": {
                  "type": "string",
                  "minLength": 0,
                  "maxLength": 180
                }
              },
              "required": [
                "id"
              ],
              "additionalProperties": false
            },
            "minItems": 0,
            "maxItems": 3
          }
        },
        "required": [],
        "additionalProperties": false
      },
      "defaultProps": {},
      "editor": [
        {
          "id": "section_background",
          "path": "props.backgroundColor",
          "control": "theme-token",
          "label": "Section background"
        },
        {
          "id": "stats_items",
          "path": "props.items",
          "control": "collection",
          "label": "Statistic",
          "collection": {
            "itemLabel": "Statistic",
            "titleField": "label",
            "idKey": "id",
            "minItems": 0,
            "maxItems": 3,
            "itemDefaults": {
              "value": "",
              "label": ""
            },
            "itemFields": [
              {
                "id": "value",
                "path": "value",
                "label": "Value",
                "control": "text",
                "maxLength": 80
              },
              {
                "id": "label",
                "path": "label",
                "label": "Label",
                "control": "text",
                "maxLength": 180
              }
            ]
          }
        }
      ]
    },
    {
      "type": "contact",
      "required": true,
      "singleton": true,
      "propsSchema": {
        "type": "object",
        "properties": {
          "backgroundColor": {
            "type": "string",
            "pattern": "^#[0-9a-fA-F]{6}$"
          },
          "eyebrow": {
            "type": "string",
            "minLength": 0,
            "maxLength": 80
          },
          "headline": {
            "type": "string",
            "minLength": 1,
            "maxLength": 180
          },
          "subtext": {
            "type": "string",
            "minLength": 0,
            "maxLength": 700
          },
          "email": {
            "type": "string",
            "minLength": 0,
            "maxLength": 254
          },
          "whatsappLabel": {
            "type": "string",
            "minLength": 0,
            "maxLength": 80
          },
          "whatsappNumber": {
            "type": "string",
            "minLength": 0,
            "maxLength": 30
          },
          "whatsappMessage": {
            "type": "string",
            "minLength": 0,
            "maxLength": 500
          },
          "xLabel": {
            "type": "string",
            "minLength": 0,
            "maxLength": 60
          },
          "xUrl": {
            "type": "string",
            "minLength": 0,
            "maxLength": 500
          },
          "linkedinLabel": {
            "type": "string",
            "minLength": 0,
            "maxLength": 60
          },
          "linkedinUrl": {
            "type": "string",
            "minLength": 0,
            "maxLength": 500
          },
          "archiveLabel": {
            "type": "string",
            "minLength": 0,
            "maxLength": 60
          },
          "archiveUrl": {
            "type": "string",
            "minLength": 0,
            "maxLength": 500
          },
          "copyrightText": {
            "type": "string",
            "minLength": 0,
            "maxLength": 180
          }
        },
        "required": [],
        "additionalProperties": false
      },
      "defaultProps": {},
      "editor": [
        {
          "id": "section_background",
          "path": "props.backgroundColor",
          "control": "theme-token",
          "label": "Section background"
        },
        {
          "id": "contact_eyebrow",
          "path": "props.eyebrow",
          "control": "text",
          "label": "Contact eyebrow"
        },
        {
          "id": "contact_headline",
          "path": "props.headline",
          "control": "textarea",
          "label": "Contact headline"
        },
        {
          "id": "contact_subtext",
          "path": "props.subtext",
          "control": "textarea",
          "label": "Contact introduction"
        },
        {
          "id": "contact_email",
          "path": "props.email",
          "control": "text",
          "label": "Contact email"
        },
        {
          "id": "whatsapp_label",
          "path": "props.whatsappLabel",
          "control": "text",
          "label": "WhatsApp / booking label"
        },
        {
          "id": "whatsapp_number",
          "path": "props.whatsappNumber",
          "control": "text",
          "label": "WhatsApp number (international digits)"
        },
        {
          "id": "whatsapp_message",
          "path": "props.whatsappMessage",
          "control": "textarea",
          "label": "WhatsApp pre-filled message (optional)"
        },
        {
          "id": "x_label",
          "path": "props.xLabel",
          "control": "text",
          "label": "X / Twitter label"
        },
        {
          "id": "x_url",
          "path": "props.xUrl",
          "control": "link",
          "label": "X / Twitter profile URL"
        },
        {
          "id": "linkedin_label",
          "path": "props.linkedinLabel",
          "control": "text",
          "label": "LinkedIn label"
        },
        {
          "id": "linkedin_url",
          "path": "props.linkedinUrl",
          "control": "link",
          "label": "LinkedIn profile URL"
        },
        {
          "id": "archive_label",
          "path": "props.archiveLabel",
          "control": "text",
          "label": "Work archive label"
        },
        {
          "id": "archive_url",
          "path": "props.archiveUrl",
          "control": "link",
          "label": "Work archive URL"
        },
        {
          "id": "copyright",
          "path": "props.copyrightText",
          "control": "text",
          "label": "Footer copyright"
        }
      ]
    }
  ]
});
