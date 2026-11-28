// Compatibility export kept in sync with the package's canonical strict JSON schema.
export const BHAVISHYA_RESIDENCES_MANIFEST = Object.freeze({
  "packageId": "tpl_bhavishya_residences_v1",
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
        "label": "Overview"
      },
      {
        "sectionType": "about",
        "label": "About"
      },
      {
        "sectionType": "highlights",
        "label": "Highlights"
      },
      {
        "sectionType": "residences",
        "label": "Residences"
      },
      {
        "sectionType": "gallery",
        "label": "Gallery"
      },
      {
        "sectionType": "faq",
        "label": "FAQs"
      },
      {
        "sectionType": "contact_info",
        "label": "Contact"
      },
      {
        "sectionType": "enquiry_form",
        "label": "Enquiry"
      }
    ],
    "actions": []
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
    "ink": "#202321",
    "muted": "#6D716C",
    "ivory": "#F5F2EA",
    "paper": "#FFFEFA",
    "champagne": "#B99A67",
    "olive": "#5B6254",
    "displayFont": "Cormorant Garamond",
    "bodyFont": "DM Sans"
  },
  "assetPurposes": [
    "logo",
    "hero",
    "residence",
    "gallery",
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
      "type": "announcement",
      "required": true,
      "singleton": true,
      "propsSchema": {
        "type": "object",
        "properties": {
          "text": {
            "type": "string",
            "minLength": 1,
            "maxLength": 180
          }
        },
        "required": [],
        "additionalProperties": false
      },
      "defaultProps": {
        "text": "PRIVATE RESIDENCE COLLECTION · ENQUIRE FOR DETAILS"
      },
      "editor": [
        {
          "id": "announcement_text",
          "path": "props.text",
          "control": "textarea",
          "label": "Announcement text"
        }
      ]
    },
    {
      "type": "header",
      "required": true,
      "singleton": true,
      "propsSchema": {
        "type": "object",
        "properties": {
          "brandName": {
            "type": "string",
            "minLength": 1,
            "maxLength": 70
          },
          "logoAssetId": {
            "type": "string",
            "minLength": 0,
            "maxLength": 68
          },
          "logoAltText": {
            "type": "string",
            "minLength": 0,
            "maxLength": 180
          },
          "ctaLabel": {
            "type": "string",
            "minLength": 1,
            "maxLength": 40
          },
          "ctaHref": {
            "type": "string",
            "minLength": 0,
            "maxLength": 500
          },
          "navItems": {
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
                  "minLength": 0,
                  "maxLength": 120
                },
                "caption": {
                  "type": "string",
                  "minLength": 0,
                  "maxLength": 140
                }
              },
              "required": [
                "id"
              ],
              "additionalProperties": false
            },
            "minItems": 0,
            "maxItems": 12
          }
        },
        "required": [],
        "additionalProperties": false
      },
      "defaultProps": {
        "brandName": "Bhavishya Residences",
        "logoAssetId": "",
        "logoAltText": "Bhavishya Residences",
        "ctaLabel": "Request details",
        "ctaHref": "#sec_enquiry",
        "navItems": [
          {
            "id": "nav_collection",
            "title": "The Collection",
            "caption": "#sec_residences"
          },
          {
            "id": "nav_story",
            "title": "The Vision",
            "caption": "#sec_about"
          },
          {
            "id": "nav_gallery",
            "title": "Gallery",
            "caption": "#sec_gallery"
          },
          {
            "id": "nav_contact",
            "title": "Contact",
            "caption": "#sec_contact_info"
          }
        ]
      },
      "editor": [
        {
          "id": "brand_name",
          "path": "props.brandName",
          "control": "text",
          "label": "Brand name"
        },
        {
          "id": "logo",
          "path": "props.logoAssetId",
          "control": "image-asset",
          "label": "Logo image"
        },
        {
          "id": "logo_alt",
          "path": "props.logoAltText",
          "control": "text",
          "label": "Logo description"
        },
        {
          "id": "header_cta",
          "path": "props.ctaLabel",
          "control": "text",
          "label": "Header button"
        },
        {
          "id": "header_cta_link",
          "path": "props.ctaHref",
          "control": "text",
          "label": "Header button link"
        },
        {
          "id": "nav_items_collection",
          "path": "props.navItems",
          "control": "collection",
          "label": "Navigation item",
          "collection": {
            "itemLabel": "Navigation item",
            "titleField": "title",
            "idKey": "id",
            "minItems": 0,
            "maxItems": 12,
            "itemDefaults": {
              "title": "The Collection",
              "caption": "#sec_residences"
            },
            "itemFields": [
              {
                "id": "title",
                "path": "title",
                "label": "title",
                "control": "text",
                "maxLength": 120
              },
              {
                "id": "caption",
                "path": "caption",
                "label": "caption",
                "control": "text",
                "maxLength": 140
              }
            ]
          }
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
          "eyebrow": {
            "type": "string",
            "minLength": 0,
            "maxLength": 100
          },
          "headline": {
            "type": "string",
            "minLength": 1,
            "maxLength": 180
          },
          "subheadline": {
            "type": "string",
            "minLength": 0,
            "maxLength": 420
          },
          "primaryCta": {
            "type": "string",
            "minLength": 1,
            "maxLength": 50
          },
          "primaryCtaHref": {
            "type": "string",
            "minLength": 0,
            "maxLength": 500
          },
          "secondaryCta": {
            "type": "string",
            "minLength": 0,
            "maxLength": 50
          },
          "secondaryCtaHref": {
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
          "locationLine": {
            "type": "string",
            "minLength": 0,
            "maxLength": 140
          },
          "layoutVariant": {
            "type": "string",
            "enum": [
              "classic",
              "centered"
            ]
          }
        },
        "required": [],
        "additionalProperties": false
      },
      "defaultProps": {
        "eyebrow": "A NEW PERSPECTIVE ON REFINED LIVING",
        "headline": "A quieter kind of extraordinary.",
        "subheadline": "Discover thoughtfully designed residences shaped around light, space and the way you want to live.",
        "primaryCta": "Explore the collection",
        "primaryCtaHref": "#sec_residences",
        "secondaryCta": "Request a private introduction",
        "secondaryCtaHref": "#sec_enquiry",
        "assetId": "",
        "imageAlt": "Contemporary residence with warm natural materials",
        "locationLine": "A place to call your own"
      },
      "editor": [
        {
          "id": "hero_eyebrow",
          "path": "props.eyebrow",
          "control": "text",
          "label": "hero_eyebrow"
        },
        {
          "id": "hero_headline",
          "path": "props.headline",
          "control": "textarea",
          "label": "Main headline"
        },
        {
          "id": "hero_intro",
          "path": "props.subheadline",
          "control": "textarea",
          "label": "Introduction"
        },
        {
          "id": "hero_primary_cta",
          "path": "props.primaryCta",
          "control": "text",
          "label": "Primary button"
        },
        {
          "id": "hero_secondary_cta",
          "path": "props.secondaryCta",
          "control": "text",
          "label": "Secondary button"
        },
        {
          "id": "hero_image",
          "path": "props.assetId",
          "control": "image-asset",
          "label": "Hero image"
        },
        {
          "id": "hero_image_alt",
          "path": "props.imageAlt",
          "control": "text",
          "label": "Hero image description"
        },
        {
          "id": "hero_primary_cta_href",
          "path": "props.primaryCtaHref",
          "control": "link",
          "label": "Primary Cta Href"
        },
        {
          "id": "hero_secondary_cta_href",
          "path": "props.secondaryCtaHref",
          "control": "link",
          "label": "Secondary Cta Href"
        },
        {
          "id": "hero_location_line",
          "path": "props.locationLine",
          "control": "text",
          "label": "Location Line"
        },
        {
          "id": "hero_layout_variant",
          "path": "props.layoutVariant",
          "control": "select",
          "label": "Layout Variant",
          "options": [
            "classic",
            "centered"
          ]
        }
      ]
    },
    {
      "type": "about",
      "required": true,
      "singleton": true,
      "propsSchema": {
        "type": "object",
        "properties": {
          "eyebrow": {
            "type": "string",
            "minLength": 0,
            "maxLength": 80
          },
          "title": {
            "type": "string",
            "minLength": 1,
            "maxLength": 160
          },
          "body": {
            "type": "string",
            "minLength": 0,
            "maxLength": 900
          },
          "note": {
            "type": "string",
            "minLength": 0,
            "maxLength": 260
          }
        },
        "required": [],
        "additionalProperties": false
      },
      "defaultProps": {
        "eyebrow": "THE BHAVISHYA VISION",
        "title": "Designed for the moments that matter.",
        "body": "A home is more than an address. It is the feeling of arriving, the comfort of considered details and the freedom to make each space your own.",
        "note": "Replace this introduction with your verified project story."
      },
      "editor": [
        {
          "id": "about_eyebrow",
          "path": "props.eyebrow",
          "control": "text",
          "label": "about_eyebrow"
        },
        {
          "id": "about_title",
          "path": "props.title",
          "control": "textarea",
          "label": "Section title"
        },
        {
          "id": "about_story",
          "path": "props.body",
          "control": "textarea",
          "label": "Story"
        },
        {
          "id": "about_note",
          "path": "props.note",
          "control": "textarea",
          "label": "Supporting note"
        }
      ]
    },
    {
      "type": "highlights",
      "required": true,
      "singleton": true,
      "propsSchema": {
        "type": "object",
        "properties": {
          "eyebrow": {
            "type": "string",
            "minLength": 0,
            "maxLength": 80
          },
          "title": {
            "type": "string",
            "minLength": 1,
            "maxLength": 140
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
                  "maxLength": 60
                },
                "label": {
                  "type": "string",
                  "minLength": 0,
                  "maxLength": 100
                }
              },
              "required": [
                "id"
              ],
              "additionalProperties": false
            },
            "minItems": 0,
            "maxItems": 12
          }
        },
        "required": [],
        "additionalProperties": false
      },
      "defaultProps": {
        "eyebrow": "A THOUGHTFUL APPROACH",
        "title": "Space to live beautifully.",
        "items": [
          {
            "id": "h1",
            "value": "01",
            "label": "Considered architecture"
          },
          {
            "id": "h2",
            "value": "02",
            "label": "Light-filled spaces"
          },
          {
            "id": "h3",
            "value": "03",
            "label": "Details with purpose"
          }
        ]
      },
      "editor": [
        {
          "id": "highlights_eyebrow",
          "path": "props.eyebrow",
          "control": "text",
          "label": "highlights_eyebrow"
        },
        {
          "id": "highlights_title",
          "path": "props.title",
          "control": "text",
          "label": "highlights_title"
        },
        {
          "id": "items_collection",
          "path": "props.items",
          "control": "collection",
          "label": "Highlight",
          "collection": {
            "itemLabel": "Highlight",
            "titleField": "label",
            "idKey": "id",
            "minItems": 0,
            "maxItems": 12,
            "itemDefaults": {
              "value": "01",
              "label": "Considered architecture"
            },
            "itemFields": [
              {
                "id": "value",
                "path": "value",
                "label": "value",
                "control": "text",
                "maxLength": 60
              },
              {
                "id": "label",
                "path": "label",
                "label": "label",
                "control": "text",
                "maxLength": 100
              }
            ]
          }
        }
      ]
    },
    {
      "type": "residences",
      "required": true,
      "singleton": true,
      "propsSchema": {
        "type": "object",
        "properties": {
          "eyebrow": {
            "type": "string",
            "minLength": 0,
            "maxLength": 80
          },
          "title": {
            "type": "string",
            "minLength": 1,
            "maxLength": 140
          },
          "description": {
            "type": "string",
            "minLength": 0,
            "maxLength": 260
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
                  "minLength": 0,
                  "maxLength": 120
                },
                "description": {
                  "type": "string",
                  "minLength": 0,
                  "maxLength": 700
                },
                "label": {
                  "type": "string",
                  "minLength": 0,
                  "maxLength": 100
                },
                "assetId": {
                  "type": "string",
                  "minLength": 0,
                  "maxLength": 68
                },
                "altText": {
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
            "maxItems": 12
          }
        },
        "required": [],
        "additionalProperties": false
      },
      "defaultProps": {
        "eyebrow": "THE COLLECTION",
        "title": "Find your own kind of space.",
        "description": "Explore the residence types and add accurate specifications for your project.",
        "items": [
          {
            "id": "r1",
            "title": "Sky Residence",
            "description": "A light-filled home with generous living spaces and a considered palette.",
            "label": "Residence collection",
            "altText": "Elegant contemporary sky residence"
          },
          {
            "id": "r2",
            "title": "Garden Residence",
            "description": "A calm retreat shaped around indoor-outdoor living.",
            "label": "Residence collection",
            "altText": "Garden-facing modern residence"
          },
          {
            "id": "r3",
            "title": "Penthouse Residence",
            "description": "An elevated setting with room to gather, unwind and make it yours.",
            "label": "Residence collection",
            "altText": "Modern penthouse living room"
          }
        ]
      },
      "editor": [
        {
          "id": "residences_eyebrow",
          "path": "props.eyebrow",
          "control": "text",
          "label": "residences_eyebrow"
        },
        {
          "id": "residences_title",
          "path": "props.title",
          "control": "text",
          "label": "residences_title"
        },
        {
          "id": "residences_intro",
          "path": "props.description",
          "control": "textarea",
          "label": "Section introduction"
        },
        {
          "id": "items_collection",
          "path": "props.items",
          "control": "collection",
          "label": "Residence",
          "collection": {
            "itemLabel": "Residence",
            "titleField": "title",
            "idKey": "id",
            "minItems": 0,
            "maxItems": 12,
            "itemDefaults": {
              "title": "Sky Residence",
              "description": "A light-filled home with generous living spaces and a considered palette.",
              "label": "Residence collection",
              "assetId": "",
              "altText": "Elegant contemporary sky residence"
            },
            "itemFields": [
              {
                "id": "title",
                "path": "title",
                "label": "title",
                "control": "text",
                "maxLength": 120
              },
              {
                "id": "description",
                "path": "description",
                "label": "description",
                "control": "textarea",
                "maxLength": 700
              },
              {
                "id": "label",
                "path": "label",
                "label": "label",
                "control": "text",
                "maxLength": 100
              },
              {
                "id": "asset_id",
                "path": "assetId",
                "label": "asset Id",
                "control": "image-asset",
                "maxLength": 68
              },
              {
                "id": "alt_text",
                "path": "altText",
                "label": "alt Text",
                "control": "text",
                "maxLength": 180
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
          "eyebrow": {
            "type": "string",
            "minLength": 0,
            "maxLength": 80
          },
          "title": {
            "type": "string",
            "minLength": 1,
            "maxLength": 140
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
                "caption": {
                  "type": "string",
                  "minLength": 0,
                  "maxLength": 140
                },
                "assetId": {
                  "type": "string",
                  "minLength": 0,
                  "maxLength": 68
                },
                "altText": {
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
            "maxItems": 12
          }
        },
        "required": [],
        "additionalProperties": false
      },
      "defaultProps": {
        "eyebrow": "A CLOSER LOOK",
        "title": "Materials, light and detail.",
        "items": [
          {
            "id": "g1",
            "caption": "The arrival",
            "altText": "Contemporary residential entrance"
          },
          {
            "id": "g2",
            "caption": "Living spaces",
            "altText": "Warm minimalist living space"
          },
          {
            "id": "g3",
            "caption": "Quiet corners",
            "altText": "Calm interior detail"
          }
        ]
      },
      "editor": [
        {
          "id": "gallery_eyebrow",
          "path": "props.eyebrow",
          "control": "text",
          "label": "gallery_eyebrow"
        },
        {
          "id": "gallery_title",
          "path": "props.title",
          "control": "text",
          "label": "gallery_title"
        },
        {
          "id": "items_collection",
          "path": "props.items",
          "control": "collection",
          "label": "Gallery item",
          "collection": {
            "itemLabel": "Gallery item",
            "titleField": "caption",
            "idKey": "id",
            "minItems": 0,
            "maxItems": 12,
            "itemDefaults": {
              "caption": "The arrival",
              "assetId": "",
              "altText": "Contemporary residential entrance"
            },
            "itemFields": [
              {
                "id": "caption",
                "path": "caption",
                "label": "caption",
                "control": "text",
                "maxLength": 140
              },
              {
                "id": "asset_id",
                "path": "assetId",
                "label": "asset Id",
                "control": "image-asset",
                "maxLength": 68
              },
              {
                "id": "alt_text",
                "path": "altText",
                "label": "alt Text",
                "control": "text",
                "maxLength": 180
              }
            ]
          }
        }
      ]
    },
    {
      "type": "faq",
      "required": false,
      "singleton": true,
      "propsSchema": {
        "type": "object",
        "properties": {
          "eyebrow": {
            "type": "string",
            "minLength": 0,
            "maxLength": 80
          },
          "title": {
            "type": "string",
            "minLength": 1,
            "maxLength": 140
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
                "question": {
                  "type": "string",
                  "minLength": 0,
                  "maxLength": 220
                },
                "answer": {
                  "type": "string",
                  "minLength": 0,
                  "maxLength": 900
                }
              },
              "required": [
                "id"
              ],
              "additionalProperties": false
            },
            "minItems": 0,
            "maxItems": 12
          }
        },
        "required": [],
        "additionalProperties": false
      },
      "defaultProps": {
        "eyebrow": "GOOD TO KNOW",
        "title": "A few helpful answers.",
        "items": [
          {
            "id": "f1",
            "question": "How can I learn more about the residences?",
            "answer": "Send an enquiry and the project team can share verified information."
          },
          {
            "id": "f2",
            "question": "Can I arrange a visit?",
            "answer": "Use the enquiry form to request a visit. Availability will be confirmed by the project team."
          },
          {
            "id": "f3",
            "question": "Where can I find current specifications?",
            "answer": "Contact the project team for the latest approved plans, specifications and disclosures."
          }
        ]
      },
      "editor": [
        {
          "id": "faq_eyebrow",
          "path": "props.eyebrow",
          "control": "text",
          "label": "faq_eyebrow"
        },
        {
          "id": "faq_title",
          "path": "props.title",
          "control": "text",
          "label": "faq_title"
        },
        {
          "id": "items_collection",
          "path": "props.items",
          "control": "collection",
          "label": "FAQ item",
          "collection": {
            "itemLabel": "FAQ item",
            "titleField": "question",
            "idKey": "id",
            "minItems": 0,
            "maxItems": 12,
            "itemDefaults": {
              "question": "How can I learn more about the residences?",
              "answer": "Send an enquiry and the project team can share verified information."
            },
            "itemFields": [
              {
                "id": "question",
                "path": "question",
                "label": "question",
                "control": "text",
                "maxLength": 220
              },
              {
                "id": "answer",
                "path": "answer",
                "label": "answer",
                "control": "textarea",
                "maxLength": 900
              }
            ]
          }
        }
      ]
    },
    {
      "type": "contact_info",
      "required": true,
      "singleton": true,
      "propsSchema": {
        "type": "object",
        "properties": {
          "title": {
            "type": "string",
            "minLength": 1,
            "maxLength": 120
          },
          "intro": {
            "type": "string",
            "minLength": 0,
            "maxLength": 260
          },
          "address": {
            "type": "string",
            "minLength": 0,
            "maxLength": 240
          },
          "phone": {
            "type": "string",
            "minLength": 0,
            "maxLength": 40
          },
          "email": {
            "type": "string",
            "minLength": 0,
            "maxLength": 254
          },
          "hours": {
            "type": "string",
            "minLength": 0,
            "maxLength": 240
          }
        },
        "required": [],
        "additionalProperties": false
      },
      "defaultProps": {
        "title": "Start a conversation.",
        "intro": "For project information, visits and general enquiries, contact the team.",
        "address": "Add verified project address",
        "phone": "Add contact phone",
        "email": "hello@example.com",
        "hours": "Add verified contact hours"
      },
      "editor": [
        {
          "id": "contact_title",
          "path": "props.title",
          "control": "text",
          "label": "contact_title"
        },
        {
          "id": "contact_intro",
          "path": "props.intro",
          "control": "textarea",
          "label": "Introduction"
        },
        {
          "id": "contact_address",
          "path": "props.address",
          "control": "textarea",
          "label": "Address"
        },
        {
          "id": "contact_phone",
          "path": "props.phone",
          "control": "text",
          "label": "contact_phone"
        },
        {
          "id": "contact_email",
          "path": "props.email",
          "control": "text",
          "label": "contact_email"
        },
        {
          "id": "contact_hours",
          "path": "props.hours",
          "control": "textarea",
          "label": "Contact hours"
        }
      ]
    },
    {
      "type": "enquiry_form",
      "required": true,
      "singleton": true,
      "propsSchema": {
        "type": "object",
        "properties": {
          "title": {
            "type": "string",
            "minLength": 1,
            "maxLength": 120
          },
          "description": {
            "type": "string",
            "minLength": 0,
            "maxLength": 260
          },
          "submitButtonLabel": {
            "type": "string",
            "minLength": 1,
            "maxLength": 50
          },
          "successMessage": {
            "type": "string",
            "minLength": 1,
            "maxLength": 200
          },
          "nameLabel": {
            "type": "string",
            "minLength": 0,
            "maxLength": 50
          },
          "phoneLabel": {
            "type": "string",
            "minLength": 0,
            "maxLength": 50
          },
          "emailLabel": {
            "type": "string",
            "minLength": 0,
            "maxLength": 50
          },
          "configurationLabel": {
            "type": "string",
            "minLength": 0,
            "maxLength": 70
          },
          "messageLabel": {
            "type": "string",
            "minLength": 0,
            "maxLength": 70
          },
          "configurationOptions": {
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
                  "minLength": 0,
                  "maxLength": 120
                }
              },
              "required": [
                "id"
              ],
              "additionalProperties": false
            },
            "minItems": 0,
            "maxItems": 12
          }
        },
        "required": [],
        "additionalProperties": false
      },
      "defaultProps": {
        "title": "Request project information",
        "description": "Share your contact details and the team can respond with verified information.",
        "submitButtonLabel": "Send enquiry",
        "successMessage": "Thank you. Your enquiry has been received.",
        "nameLabel": "Your name",
        "phoneLabel": "Phone number",
        "emailLabel": "Email address",
        "configurationLabel": "Area of interest",
        "messageLabel": "Message",
        "configurationOptions": [
          {
            "id": "i1",
            "title": "Sky Residence"
          },
          {
            "id": "i2",
            "title": "Garden Residence"
          },
          {
            "id": "i3",
            "title": "Penthouse Residence"
          },
          {
            "id": "i4",
            "title": "General information"
          }
        ]
      },
      "editor": [
        {
          "id": "enquiry_title",
          "path": "props.title",
          "control": "text",
          "label": "enquiry_title"
        },
        {
          "id": "enquiry_intro",
          "path": "props.description",
          "control": "textarea",
          "label": "Introduction"
        },
        {
          "id": "enquiry_button",
          "path": "props.submitButtonLabel",
          "control": "text",
          "label": "enquiry_button"
        },
        {
          "id": "enquiry_name_label",
          "path": "props.nameLabel",
          "control": "text",
          "label": "enquiry_name_label"
        },
        {
          "id": "enquiry_phone_label",
          "path": "props.phoneLabel",
          "control": "text",
          "label": "enquiry_phone_label"
        },
        {
          "id": "enquiry_email_label",
          "path": "props.emailLabel",
          "control": "text",
          "label": "enquiry_email_label"
        },
        {
          "id": "enquiry_message_label",
          "path": "props.messageLabel",
          "control": "text",
          "label": "enquiry_message_label"
        },
        {
          "id": "configuration_options_collection",
          "path": "props.configurationOptions",
          "control": "collection",
          "label": "Interest option",
          "collection": {
            "itemLabel": "Interest option",
            "titleField": "title",
            "idKey": "id",
            "minItems": 0,
            "maxItems": 12,
            "itemDefaults": {
              "title": "Sky Residence"
            },
            "itemFields": [
              {
                "id": "title",
                "path": "title",
                "label": "title",
                "control": "text",
                "maxLength": 120
              }
            ]
          }
        },
        {
          "id": "enquiry_form_success_message",
          "path": "props.successMessage",
          "control": "text",
          "label": "Success Message"
        },
        {
          "id": "enquiry_form_configuration_label",
          "path": "props.configurationLabel",
          "control": "text",
          "label": "Configuration Label"
        }
      ]
    },
    {
      "type": "footer",
      "required": true,
      "singleton": true,
      "propsSchema": {
        "type": "object",
        "properties": {
          "brandName": {
            "type": "string",
            "minLength": 1,
            "maxLength": 100
          },
          "tagline": {
            "type": "string",
            "minLength": 0,
            "maxLength": 200
          },
          "copyrightText": {
            "type": "string",
            "minLength": 0,
            "maxLength": 160
          }
        },
        "required": [],
        "additionalProperties": false
      },
      "defaultProps": {
        "brandName": "Bhavishya Residences",
        "tagline": "A considered place to call home.",
        "copyrightText": "© 2026 Bhavishya Residences. All rights reserved."
      },
      "editor": [
        {
          "id": "footer_brand",
          "path": "props.brandName",
          "control": "text",
          "label": "footer_brand"
        },
        {
          "id": "footer_tagline",
          "path": "props.tagline",
          "control": "text",
          "label": "footer_tagline"
        },
        {
          "id": "footer_copyright",
          "path": "props.copyrightText",
          "control": "textarea",
          "label": "Copyright"
        }
      ]
    }
  ]
});
