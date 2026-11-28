// Compatibility export kept in sync with the package's canonical strict JSON schema.
export const MAISON_VELOUR_MANIFEST = Object.freeze({
  "packageId": "tpl_maison_velour_v1",
  "packageVersion": "1.0.0",
  "documentSchemaVersion": 1,
  "rendererCompatibility": {
    "minimum": "1.0.0"
  },
  "manifestFormatVersion": 1,
  "ownerDashboard": {
    "contractVersion": 1,
    "type": "custom-enquiry",
    "title": "Custom cake enquiry dashboard",
    "description": "Review cake, tasting and floral requests, search by creation type, and contact customers directly.",
    "filterFieldId": "creation_type",
    "filterAllLabel": "All creation types",
    "messageFields": [
      {
        "id": "creation_type",
        "label": "Creation requested",
        "messageLabel": "Creation type"
      },
      {
        "id": "celebration_date",
        "label": "Celebration date",
        "messageLabel": "Celebration date"
      },
      {
        "id": "requirements",
        "label": "Customer requirements",
        "messageLabel": "Details",
        "multiline": true
      }
    ]
  },
  "showcase": {
    "contractVersion": 1,
    "slides": [
      {
        "sectionType": "hero",
        "label": "Home"
      },
      {
        "sectionType": "about",
        "label": "Our Craft"
      },
      {
        "sectionType": "creations",
        "label": "Creations"
      },
      {
        "sectionType": "gallery",
        "label": "Lookbook"
      },
      {
        "sectionType": "testimonials",
        "label": "Reviews"
      },
      {
        "sectionType": "contact_info",
        "label": "Visit & Contact"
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
    "rose100": "#FDB3C2",
    "rose300": "#F891A5",
    "rose500": "#E56D85",
    "rose700": "#BF3853",
    "rose900": "#A41F39",
    "canvas": "#FFF9FA",
    "surface": "#FFFFFF",
    "tint": "#FFF0F3",
    "textPrimary": "#3A0D17",
    "textSecondary": "#6E3B47",
    "border": "#FCD5DD",
    "displayFont": "Cormorant Garamond",
    "bodyFont": "DM Sans"
  },
  "assetPurposes": [
    "logo",
    "hero",
    "about",
    "creation",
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
          "backgroundColor": {
            "type": "string",
            "pattern": "^#[0-9a-fA-F]{6}$"
          },
          "text": {
            "type": "string",
            "minLength": 1,
            "maxLength": 220
          }
        },
        "required": [],
        "additionalProperties": false
      },
      "defaultProps": {},
      "editor": [
        {
          "id": "announcement_text",
          "path": "props.text",
          "control": "textarea",
          "label": "Announcement text"
        },
        {
          "id": "announcement_background_color",
          "path": "props.backgroundColor",
          "control": "theme-token",
          "label": "Background Color"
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
          "backgroundColor": {
            "type": "string",
            "pattern": "^#[0-9a-fA-F]{6}$"
          },
          "brandName": {
            "type": "string",
            "minLength": 1,
            "maxLength": 80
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
                  "maxLength": 140
                },
                "href": {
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
            "maxItems": 12
          },
          "ctaLabel": {
            "type": "string",
            "minLength": 1,
            "maxLength": 60
          },
          "ctaHref": {
            "type": "string",
            "minLength": 0,
            "maxLength": 500
          },
          "layoutVariant": {
            "type": "string",
            "maxLength": 60,
            "enum": [
              "classic-studio"
            ]
          }
        },
        "required": [],
        "additionalProperties": false
      },
      "defaultProps": {},
      "editor": [
        {
          "id": "brand_name",
          "path": "props.brandName",
          "control": "text",
          "label": "Brand name"
        },
        {
          "id": "navigation_json",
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
              "title": "",
              "href": ""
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
                "id": "href",
                "path": "href",
                "label": "Href",
                "control": "textarea",
                "maxLength": 500
              }
            ]
          }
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
          "id": "header_background_color",
          "path": "props.backgroundColor",
          "control": "theme-token",
          "label": "Background Color"
        },
        {
          "id": "header_layout_variant",
          "path": "props.layoutVariant",
          "control": "select",
          "label": "Layout Variant",
          "options": [
            "classic-studio"
          ]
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
          "eyebrow": {
            "type": "string",
            "minLength": 0,
            "maxLength": 120
          },
          "headline": {
            "type": "string",
            "minLength": 1,
            "maxLength": 240
          },
          "description": {
            "type": "string",
            "minLength": 0,
            "maxLength": 900
          },
          "primaryCta": {
            "type": "string",
            "minLength": 0,
            "maxLength": 80
          },
          "primaryCtaHref": {
            "type": "string",
            "minLength": 0,
            "maxLength": 500
          },
          "secondaryCta": {
            "type": "string",
            "minLength": 0,
            "maxLength": 80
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
          "badgeTitle": {
            "type": "string",
            "minLength": 0,
            "maxLength": 100
          },
          "badgeCaption": {
            "type": "string",
            "minLength": 0,
            "maxLength": 180
          },
          "layoutVariant": {
            "type": "string",
            "maxLength": 60,
            "enum": [
              "editorial-split",
              "centered-story"
            ]
          }
        },
        "required": [],
        "additionalProperties": false
      },
      "defaultProps": {},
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
          "id": "hero_description",
          "path": "props.description",
          "control": "textarea",
          "label": "Introduction"
        },
        {
          "id": "hero_primary_cta",
          "path": "props.primaryCta",
          "control": "text",
          "label": "hero_primary_cta"
        },
        {
          "id": "hero_primary_cta_link",
          "path": "props.primaryCtaHref",
          "control": "link",
          "label": "Primary button link"
        },
        {
          "id": "hero_secondary_cta",
          "path": "props.secondaryCta",
          "control": "text",
          "label": "hero_secondary_cta"
        },
        {
          "id": "hero_secondary_cta_link",
          "path": "props.secondaryCtaHref",
          "control": "link",
          "label": "Secondary button link"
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
          "id": "badge_title",
          "path": "props.badgeTitle",
          "control": "text",
          "label": "badge_title"
        },
        {
          "id": "badge_caption",
          "path": "props.badgeCaption",
          "control": "textarea",
          "label": "badge_caption"
        },
        {
          "id": "hero_background_color",
          "path": "props.backgroundColor",
          "control": "theme-token",
          "label": "Background Color"
        },
        {
          "id": "hero_image_position",
          "path": "props.imagePosition",
          "control": "select",
          "label": "Image Position",
          "options": [
            "center",
            "top",
            "bottom",
            "left",
            "right"
          ]
        },
        {
          "id": "hero_layout_variant",
          "path": "props.layoutVariant",
          "control": "select",
          "label": "Layout Variant",
          "options": [
            "editorial-split",
            "centered-story"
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
          "backgroundColor": {
            "type": "string",
            "pattern": "^#[0-9a-fA-F]{6}$"
          },
          "eyebrow": {
            "type": "string",
            "minLength": 0,
            "maxLength": 100
          },
          "title": {
            "type": "string",
            "minLength": 1,
            "maxLength": 220
          },
          "paragraphOne": {
            "type": "string",
            "minLength": 0,
            "maxLength": 1200
          },
          "paragraphTwo": {
            "type": "string",
            "minLength": 0,
            "maxLength": 1200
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
          "stats": {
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
      "defaultProps": {},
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
          "id": "about_paragraph_one",
          "path": "props.paragraphOne",
          "control": "textarea",
          "label": "about_paragraph_one"
        },
        {
          "id": "about_paragraph_two",
          "path": "props.paragraphTwo",
          "control": "textarea",
          "label": "about_paragraph_two"
        },
        {
          "id": "about_image",
          "path": "props.assetId",
          "control": "image-asset",
          "label": "About image"
        },
        {
          "id": "about_image_alt",
          "path": "props.imageAlt",
          "control": "text",
          "label": "About image description"
        },
        {
          "id": "about_stats_json",
          "path": "props.stats",
          "control": "collection",
          "label": "Statistic",
          "collection": {
            "itemLabel": "Statistic",
            "titleField": "label",
            "idKey": "id",
            "minItems": 0,
            "maxItems": 12,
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
                "maxLength": 60
              },
              {
                "id": "label",
                "path": "label",
                "label": "Label",
                "control": "text",
                "maxLength": 140
              }
            ]
          }
        },
        {
          "id": "about_background_color",
          "path": "props.backgroundColor",
          "control": "theme-token",
          "label": "Background Color"
        },
        {
          "id": "about_image_position",
          "path": "props.imagePosition",
          "control": "select",
          "label": "Image Position",
          "options": [
            "center",
            "top",
            "bottom",
            "left",
            "right"
          ]
        }
      ]
    },
    {
      "type": "creations",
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
            "maxLength": 100
          },
          "title": {
            "type": "string",
            "minLength": 1,
            "maxLength": 180
          },
          "subtitle": {
            "type": "string",
            "minLength": 0,
            "maxLength": 500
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
                  "maxLength": 140
                },
                "description": {
                  "type": "string",
                  "minLength": 0,
                  "maxLength": 900
                },
                "price": {
                  "type": "string",
                  "minLength": 0,
                  "maxLength": 60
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
                  "minLength": 0,
                  "maxLength": 240,
                  "enum": [
                    "center",
                    "top",
                    "bottom",
                    "left",
                    "right"
                  ]
                },
                "ctaLabel": {
                  "type": "string",
                  "minLength": 0,
                  "maxLength": 80
                },
                "ctaHref": {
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
            "maxItems": 12
          }
        },
        "required": [],
        "additionalProperties": false
      },
      "defaultProps": {},
      "editor": [
        {
          "id": "creations_eyebrow",
          "path": "props.eyebrow",
          "control": "text",
          "label": "creations_eyebrow"
        },
        {
          "id": "creations_title",
          "path": "props.title",
          "control": "text",
          "label": "creations_title"
        },
        {
          "id": "creations_subtitle",
          "path": "props.subtitle",
          "control": "textarea",
          "label": "creations_subtitle"
        },
        {
          "id": "items_collection",
          "path": "props.items",
          "control": "collection",
          "label": "Creation",
          "collection": {
            "itemLabel": "Creation",
            "titleField": "title",
            "idKey": "id",
            "minItems": 0,
            "maxItems": 12,
            "itemDefaults": {
              "title": "",
              "description": "",
              "price": "",
              "assetId": "",
              "imageAlt": "",
              "imagePosition": "",
              "ctaLabel": "",
              "ctaHref": ""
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
                "id": "description",
                "path": "description",
                "label": "Description",
                "control": "textarea",
                "maxLength": 900
              },
              {
                "id": "price",
                "path": "price",
                "label": "Price",
                "control": "text",
                "maxLength": 60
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
                "maxLength": 240,
                "options": [
                  "center",
                  "top",
                  "bottom",
                  "left",
                  "right"
                ]
              },
              {
                "id": "cta_label",
                "path": "ctaLabel",
                "label": "Cta Label",
                "control": "text",
                "maxLength": 80
              },
              {
                "id": "cta_href",
                "path": "ctaHref",
                "label": "Cta Href",
                "control": "textarea",
                "maxLength": 500
              }
            ]
          }
        },
        {
          "id": "creations_background_color",
          "path": "props.backgroundColor",
          "control": "theme-token",
          "label": "Background Color"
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
          "backgroundColor": {
            "type": "string",
            "pattern": "^#[0-9a-fA-F]{6}$"
          },
          "eyebrow": {
            "type": "string",
            "minLength": 0,
            "maxLength": 100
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
                "caption": {
                  "type": "string",
                  "minLength": 0,
                  "maxLength": 160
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
                  "minLength": 0,
                  "maxLength": 240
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
      "defaultProps": {},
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
            "idKey": "id",
            "minItems": 0,
            "maxItems": 12,
            "itemDefaults": {
              "caption": "",
              "assetId": "",
              "imageAlt": "",
              "imagePosition": ""
            },
            "itemFields": [
              {
                "id": "caption",
                "path": "caption",
                "label": "Caption",
                "control": "text",
                "maxLength": 160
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
                "control": "text",
                "maxLength": 240
              }
            ]
          }
        },
        {
          "id": "gallery_background_color",
          "path": "props.backgroundColor",
          "control": "theme-token",
          "label": "Background Color"
        }
      ]
    },
    {
      "type": "testimonials",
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
            "maxLength": 100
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
                "quote": {
                  "type": "string",
                  "minLength": 0,
                  "maxLength": 900
                },
                "author": {
                  "type": "string",
                  "minLength": 0,
                  "maxLength": 120
                },
                "occasion": {
                  "type": "string",
                  "minLength": 0,
                  "maxLength": 240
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
      "defaultProps": {},
      "editor": [
        {
          "id": "reviews_eyebrow",
          "path": "props.eyebrow",
          "control": "text",
          "label": "reviews_eyebrow"
        },
        {
          "id": "reviews_title",
          "path": "props.title",
          "control": "text",
          "label": "reviews_title"
        },
        {
          "id": "items_collection",
          "path": "props.items",
          "control": "collection",
          "label": "Testimonial",
          "collection": {
            "itemLabel": "Testimonial",
            "idKey": "id",
            "minItems": 0,
            "maxItems": 12,
            "itemDefaults": {
              "quote": "",
              "author": "",
              "occasion": ""
            },
            "itemFields": [
              {
                "id": "quote",
                "path": "quote",
                "label": "Quote",
                "control": "textarea",
                "maxLength": 900
              },
              {
                "id": "author",
                "path": "author",
                "label": "Author",
                "control": "text",
                "maxLength": 120
              },
              {
                "id": "occasion",
                "path": "occasion",
                "label": "Occasion",
                "control": "text",
                "maxLength": 240
              }
            ]
          }
        },
        {
          "id": "testimonials_background_color",
          "path": "props.backgroundColor",
          "control": "theme-token",
          "label": "Background Color"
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
          "backgroundColor": {
            "type": "string",
            "pattern": "^#[0-9a-fA-F]{6}$"
          },
          "eyebrow": {
            "type": "string",
            "minLength": 0,
            "maxLength": 100
          },
          "title": {
            "type": "string",
            "minLength": 1,
            "maxLength": 180
          },
          "intro": {
            "type": "string",
            "minLength": 0,
            "maxLength": 700
          },
          "addressLabel": {
            "type": "string",
            "minLength": 0,
            "maxLength": 100
          },
          "orderDeskLabel": {
            "type": "string",
            "minLength": 0,
            "maxLength": 100
          },
          "phoneLabel": {
            "type": "string",
            "minLength": 0,
            "maxLength": 100
          },
          "emailLabel": {
            "type": "string",
            "minLength": 0,
            "maxLength": 100
          },
          "hoursLabel": {
            "type": "string",
            "minLength": 0,
            "maxLength": 100
          },
          "address": {
            "type": "string",
            "minLength": 0,
            "maxLength": 260
          },
          "phone": {
            "type": "string",
            "minLength": 0,
            "maxLength": 50
          },
          "email": {
            "type": "string",
            "minLength": 0,
            "maxLength": 254
          },
          "hours": {
            "type": "string",
            "minLength": 0,
            "maxLength": 260
          }
        },
        "required": [],
        "additionalProperties": false
      },
      "defaultProps": {},
      "editor": [
        {
          "id": "contact_eyebrow",
          "path": "props.eyebrow",
          "control": "text",
          "label": "contact_eyebrow"
        },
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
          "label": "contact_intro"
        },
        {
          "id": "contact_address",
          "path": "props.address",
          "control": "textarea",
          "label": "contact_address"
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
          "label": "contact_hours"
        },
        {
          "id": "contact_info_background_color",
          "path": "props.backgroundColor",
          "control": "theme-token",
          "label": "Background Color"
        },
        {
          "id": "contact_info_address_label",
          "path": "props.addressLabel",
          "control": "text",
          "label": "Address Label"
        },
        {
          "id": "contact_info_order_desk_label",
          "path": "props.orderDeskLabel",
          "control": "text",
          "label": "Order Desk Label"
        },
        {
          "id": "contact_info_phone_label",
          "path": "props.phoneLabel",
          "control": "text",
          "label": "Phone Label"
        },
        {
          "id": "contact_info_email_label",
          "path": "props.emailLabel",
          "control": "link",
          "label": "Email Label"
        },
        {
          "id": "contact_info_hours_label",
          "path": "props.hoursLabel",
          "control": "text",
          "label": "Hours Label"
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
          "backgroundColor": {
            "type": "string",
            "pattern": "^#[0-9a-fA-F]{6}$"
          },
          "title": {
            "type": "string",
            "minLength": 1,
            "maxLength": 180
          },
          "description": {
            "type": "string",
            "minLength": 0,
            "maxLength": 500
          },
          "submitButtonLabel": {
            "type": "string",
            "minLength": 1,
            "maxLength": 80
          },
          "successMessage": {
            "type": "string",
            "minLength": 1,
            "maxLength": 240
          },
          "nameLabel": {
            "type": "string",
            "minLength": 0,
            "maxLength": 80
          },
          "phoneLabel": {
            "type": "string",
            "minLength": 0,
            "maxLength": 80
          },
          "emailLabel": {
            "type": "string",
            "minLength": 0,
            "maxLength": 80
          },
          "typeLabel": {
            "type": "string",
            "minLength": 0,
            "maxLength": 80
          },
          "dateLabel": {
            "type": "string",
            "minLength": 0,
            "maxLength": 80
          },
          "notesLabel": {
            "type": "string",
            "minLength": 0,
            "maxLength": 120
          },
          "typeOptions": {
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
          },
          "namePlaceholder": {
            "type": "string",
            "minLength": 0,
            "maxLength": 120
          },
          "phonePlaceholder": {
            "type": "string",
            "minLength": 0,
            "maxLength": 80
          },
          "emailPlaceholder": {
            "type": "string",
            "minLength": 0,
            "maxLength": 120
          },
          "notesPlaceholder": {
            "type": "string",
            "minLength": 0,
            "maxLength": 500
          }
        },
        "required": [],
        "additionalProperties": false
      },
      "defaultProps": {
        "namePlaceholder": "e.g. Natasha Roy",
        "phonePlaceholder": "+91 98765 43210",
        "emailPlaceholder": "you@example.com",
        "notesPlaceholder": "e.g. guest count, flavours and theme details"
      },
      "editor": [
        {
          "id": "form_title",
          "path": "props.title",
          "control": "text",
          "label": "form_title"
        },
        {
          "id": "form_description",
          "path": "props.description",
          "control": "textarea",
          "label": "form_description"
        },
        {
          "id": "form_button",
          "path": "props.submitButtonLabel",
          "control": "text",
          "label": "form_button"
        },
        {
          "id": "form_success",
          "path": "props.successMessage",
          "control": "textarea",
          "label": "form_success"
        },
        {
          "id": "form_email_label",
          "path": "props.emailLabel",
          "control": "text",
          "label": "form_email_label"
        },
        {
          "id": "form_type_label",
          "path": "props.typeLabel",
          "control": "text",
          "label": "form_type_label"
        },
        {
          "id": "form_date_label",
          "path": "props.dateLabel",
          "control": "text",
          "label": "form_date_label"
        },
        {
          "id": "form_notes_label",
          "path": "props.notesLabel",
          "control": "text",
          "label": "form_notes_label"
        },
        {
          "id": "name_placeholder",
          "path": "props.namePlaceholder",
          "control": "text",
          "label": "Name Placeholder"
        },
        {
          "id": "phone_placeholder",
          "path": "props.phonePlaceholder",
          "control": "text",
          "label": "Phone Placeholder"
        },
        {
          "id": "email_placeholder",
          "path": "props.emailPlaceholder",
          "control": "text",
          "label": "Email Placeholder"
        },
        {
          "id": "notes_placeholder",
          "path": "props.notesPlaceholder",
          "control": "text",
          "label": "Notes Placeholder"
        },
        {
          "id": "type_options_collection",
          "path": "props.typeOptions",
          "control": "collection",
          "label": "Form option",
          "collection": {
            "itemLabel": "Form option",
            "titleField": "title",
            "idKey": "id",
            "minItems": 0,
            "maxItems": 12,
            "itemDefaults": {
              "title": ""
            },
            "itemFields": [
              {
                "id": "title",
                "path": "title",
                "label": "Title",
                "control": "text",
                "maxLength": 140
              }
            ]
          }
        },
        {
          "id": "enquiry_form_background_color",
          "path": "props.backgroundColor",
          "control": "theme-token",
          "label": "Background Color"
        },
        {
          "id": "enquiry_form_name_label",
          "path": "props.nameLabel",
          "control": "text",
          "label": "Name Label"
        },
        {
          "id": "enquiry_form_phone_label",
          "path": "props.phoneLabel",
          "control": "text",
          "label": "Phone Label"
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
          "backgroundColor": {
            "type": "string",
            "pattern": "^#[0-9a-fA-F]{6}$"
          },
          "brandName": {
            "type": "string",
            "minLength": 1,
            "maxLength": 100
          },
          "tagline": {
            "type": "string",
            "minLength": 0,
            "maxLength": 240
          },
          "copyrightText": {
            "type": "string",
            "minLength": 0,
            "maxLength": 180
          },
          "paletteVisible": {
            "type": "boolean"
          },
          "layoutVariant": {
            "type": "string",
            "maxLength": 60,
            "enum": [
              "editorial-footer"
            ]
          }
        },
        "required": [],
        "additionalProperties": false
      },
      "defaultProps": {},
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
          "control": "text",
          "label": "footer_copyright"
        },
        {
          "id": "footer_background_color",
          "path": "props.backgroundColor",
          "control": "theme-token",
          "label": "Background Color"
        },
        {
          "id": "footer_palette_visible",
          "path": "props.paletteVisible",
          "control": "toggle",
          "label": "Palette Visible"
        },
        {
          "id": "footer_layout_variant",
          "path": "props.layoutVariant",
          "control": "select",
          "label": "Layout Variant",
          "options": [
            "editorial-footer"
          ]
        }
      ]
    }
  ]
});
