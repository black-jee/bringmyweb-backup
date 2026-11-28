// Compatibility export kept in sync with the package's canonical strict JSON schema.
export const VIBE_CARD_MANIFEST = Object.freeze({
  "packageId": "tpl_vibe_card_v1",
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
        "sectionType": "profile",
        "label": "Profile"
      },
      {
        "sectionType": "spotlight",
        "label": "Featured"
      },
      {
        "sectionType": "links",
        "label": "Links"
      },
      {
        "sectionType": "gallery",
        "label": "Gallery"
      },
      {
        "sectionType": "inquiry",
        "label": "Connect"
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
    "canvas": "#F7F5FA",
    "ink": "#1E1B2E",
    "border": "#E8E5EF",
    "accent": "#6C5CE7",
    "muted": "#716D80",
    "surface": "#FFFFFF",
    "displayFont": "Plus Jakarta Sans",
    "bodyFont": "Inter"
  },
  "assetPurposes": [
    "avatar",
    "spotlight",
    "gallery"
  ],
  "registration": {
    "maxFields": 2,
    "fieldTypes": [
      "text",
      "email"
    ]
  },
  "sections": [
    {
      "type": "profile",
      "required": true,
      "singleton": true,
      "propsSchema": {
        "type": "object",
        "properties": {
          "name": {
            "type": "string",
            "minLength": 1,
            "maxLength": 100
          },
          "nicheTag": {
            "type": "string",
            "minLength": 0,
            "maxLength": 80
          },
          "bio": {
            "type": "string",
            "minLength": 0,
            "maxLength": 360
          },
          "avatarAssetId": {
            "type": "string",
            "minLength": 0,
            "maxLength": 68
          },
          "instagramUrl": {
            "type": "string",
            "minLength": 0,
            "maxLength": 500
          },
          "youtubeUrl": {
            "type": "string",
            "minLength": 0,
            "maxLength": 500
          },
          "xUrl": {
            "type": "string",
            "minLength": 0,
            "maxLength": 500
          },
          "whatsappNumber": {
            "type": "string",
            "minLength": 0,
            "maxLength": 24
          }
        },
        "required": [],
        "additionalProperties": false
      },
      "defaultProps": {},
      "editor": [
        {
          "id": "name",
          "path": "props.name",
          "control": "text",
          "label": "Creator / brand name"
        },
        {
          "id": "niche_tag",
          "path": "props.nicheTag",
          "control": "text",
          "label": "Niche badge"
        },
        {
          "id": "bio",
          "path": "props.bio",
          "control": "textarea",
          "label": "Short bio"
        },
        {
          "id": "avatar",
          "path": "props.avatarAssetId",
          "control": "image-asset",
          "label": "Profile photo"
        },
        {
          "id": "instagram",
          "path": "props.instagramUrl",
          "control": "link",
          "label": "Instagram URL"
        },
        {
          "id": "youtube",
          "path": "props.youtubeUrl",
          "control": "link",
          "label": "YouTube URL"
        },
        {
          "id": "x",
          "path": "props.xUrl",
          "control": "link",
          "label": "X profile URL"
        },
        {
          "id": "whatsapp",
          "path": "props.whatsappNumber",
          "control": "text",
          "label": "WhatsApp number (international digits)"
        }
      ]
    },
    {
      "type": "spotlight",
      "required": false,
      "singleton": true,
      "propsSchema": {
        "type": "object",
        "properties": {
          "badge": {
            "type": "string",
            "minLength": 0,
            "maxLength": 60
          },
          "title": {
            "type": "string",
            "minLength": 1,
            "maxLength": 160
          },
          "description": {
            "type": "string",
            "minLength": 0,
            "maxLength": 500
          },
          "ctaLabel": {
            "type": "string",
            "minLength": 0,
            "maxLength": 80
          },
          "ctaUrl": {
            "type": "string",
            "minLength": 0,
            "maxLength": 500
          },
          "imageAssetId": {
            "type": "string",
            "minLength": 0,
            "maxLength": 68
          }
        },
        "required": [],
        "additionalProperties": false
      },
      "defaultProps": {},
      "editor": [
        {
          "id": "badge",
          "path": "props.badge",
          "control": "text",
          "label": "Spotlight badge"
        },
        {
          "id": "title",
          "path": "props.title",
          "control": "textarea",
          "label": "Featured title"
        },
        {
          "id": "description",
          "path": "props.description",
          "control": "textarea",
          "label": "Featured description"
        },
        {
          "id": "cta_label",
          "path": "props.ctaLabel",
          "control": "text",
          "label": "Button label"
        },
        {
          "id": "cta_url",
          "path": "props.ctaUrl",
          "control": "link",
          "label": "Button destination"
        },
        {
          "id": "image",
          "path": "props.imageAssetId",
          "control": "image-asset",
          "label": "Featured image"
        }
      ]
    },
    {
      "type": "links",
      "required": false,
      "singleton": true,
      "propsSchema": {
        "type": "object",
        "properties": {
          "title": {
            "type": "string",
            "minLength": 0,
            "maxLength": 100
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
                  "maxLength": 120
                },
                "description": {
                  "type": "string",
                  "minLength": 0,
                  "maxLength": 360
                },
                "url": {
                  "type": "string",
                  "minLength": 0,
                  "maxLength": 500
                },
                "label": {
                  "type": "string",
                  "minLength": 0,
                  "maxLength": 80
                }
              },
              "required": [
                "id"
              ],
              "additionalProperties": false
            },
            "minItems": 0,
            "maxItems": 5
          }
        },
        "required": [],
        "additionalProperties": false
      },
      "defaultProps": {},
      "editor": [
        {
          "id": "links_title",
          "path": "props.title",
          "control": "text",
          "label": "Links heading"
        },
        {
          "id": "links_items",
          "path": "props.items",
          "control": "collection",
          "label": "Link",
          "collection": {
            "itemLabel": "link",
            "titleField": "title",
            "idKey": "id",
            "minItems": 0,
            "maxItems": 5,
            "itemDefaults": {
              "title": "",
              "description": "",
              "url": "",
              "label": ""
            },
            "itemFields": [
              {
                "id": "title",
                "path": "title",
                "label": "Link title",
                "control": "text",
                "maxLength": 120
              },
              {
                "id": "description",
                "path": "description",
                "label": "Description",
                "control": "textarea",
                "maxLength": 360
              },
              {
                "id": "url",
                "path": "url",
                "label": "Destination URL",
                "control": "text",
                "maxLength": 500
              },
              {
                "id": "label",
                "path": "label",
                "label": "Small label",
                "control": "text",
                "maxLength": 80
              }
            ]
          }
        }
      ]
    },
    {
      "type": "gallery",
      "required": false,
      "singleton": true,
      "propsSchema": {
        "type": "object",
        "properties": {
          "title": {
            "type": "string",
            "minLength": 0,
            "maxLength": 100
          },
          "handle": {
            "type": "string",
            "minLength": 0,
            "maxLength": 80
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
                  "maxLength": 120
                },
                "description": {
                  "type": "string",
                  "minLength": 0,
                  "maxLength": 360
                },
                "url": {
                  "type": "string",
                  "minLength": 0,
                  "maxLength": 500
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
          "id": "gallery_title",
          "path": "props.title",
          "control": "text",
          "label": "Gallery heading"
        },
        {
          "id": "gallery_handle",
          "path": "props.handle",
          "control": "text",
          "label": "Creator handle"
        },
        {
          "id": "gallery_items",
          "path": "props.items",
          "control": "collection",
          "label": "Gallery item",
          "collection": {
            "itemLabel": "gallery item",
            "titleField": "title",
            "idKey": "id",
            "minItems": 0,
            "maxItems": 3,
            "itemDefaults": {
              "title": "",
              "description": "",
              "url": ""
            },
            "itemFields": [
              {
                "id": "title",
                "path": "title",
                "label": "Image title",
                "control": "text",
                "maxLength": 120
              },
              {
                "id": "description",
                "path": "description",
                "label": "Image description",
                "control": "textarea",
                "maxLength": 360
              },
              {
                "id": "url",
                "path": "url",
                "label": "Image destination URL",
                "control": "text",
                "maxLength": 500
              }
            ]
          }
        }
      ]
    },
    {
      "type": "inquiry",
      "required": false,
      "singleton": true,
      "propsSchema": {
        "type": "object",
        "properties": {
          "headline": {
            "type": "string",
            "minLength": 0,
            "maxLength": 140
          },
          "subtext": {
            "type": "string",
            "minLength": 0,
            "maxLength": 360
          },
          "email": {
            "type": "string",
            "minLength": 0,
            "maxLength": 254
          },
          "whatsappNumber": {
            "type": "string",
            "minLength": 0,
            "maxLength": 24
          },
          "whatsappMessage": {
            "type": "string",
            "minLength": 0,
            "maxLength": 300
          }
        },
        "required": [],
        "additionalProperties": false
      },
      "defaultProps": {},
      "editor": [
        {
          "id": "headline",
          "path": "props.headline",
          "control": "text",
          "label": "Connect headline"
        },
        {
          "id": "subtext",
          "path": "props.subtext",
          "control": "textarea",
          "label": "Connect description"
        },
        {
          "id": "email",
          "path": "props.email",
          "control": "text",
          "label": "Contact email"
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
          "label": "WhatsApp pre-filled message"
        }
      ]
    }
  ]
});
