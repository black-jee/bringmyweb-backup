// Compatibility export kept in sync with the package's canonical strict JSON schema.
export const SOLSTICE_ROASTERY_MANIFEST = Object.freeze({
  "packageId": "tpl_solstice_roastery_v1",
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
        "sectionType": "about",
        "label": "Our Story"
      },
      {
        "sectionType": "menu",
        "label": "Menu"
      },
      {
        "sectionType": "gallery",
        "label": "Gallery"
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
    "oceanDeep": "#213843",
    "tealMuted": "#468D8B",
    "seafoamSage": "#74B3A8",
    "sandApricot": "#F6DAC0",
    "peachSunlit": "#FEAF76",
    "terracotta": "#DA6D58",
    "canvas": "#FDF8F3",
    "card": "#FFFFFF",
    "displayFont": "Syne",
    "bodyFont": "DM Sans"
  },
  "assetPurposes": [
    "logo",
    "hero",
    "about",
    "menu",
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
      "defaultProps": {},
      "editor": [
        {
          "id": "ticker_text",
          "path": "props.text",
          "control": "textarea",
          "label": "Announcement bar"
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
            "maxLength": 60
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
                  "maxLength": 100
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
            "maxItems": 12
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
          "label": "Business name"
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
          "label": "Logo alt text"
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
          "control": "link",
          "label": "Header button link"
        },
        {
          "id": "navigation_items",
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
              "title": "Our Craft",
              "url": "#sec_about"
            },
            "itemFields": [
              {
                "id": "title",
                "path": "title",
                "label": "title",
                "control": "text",
                "maxLength": 100
              },
              {
                "id": "url",
                "path": "url",
                "label": "url",
                "control": "textarea",
                "maxLength": 500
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
            "maxLength": 120
          },
          "headline": {
            "type": "string",
            "minLength": 1,
            "maxLength": 180
          },
          "accentText": {
            "type": "string",
            "minLength": 0,
            "maxLength": 80
          },
          "headlineSuffix": {
            "type": "string",
            "minLength": 0,
            "maxLength": 40
          },
          "subheadline": {
            "type": "string",
            "minLength": 0,
            "maxLength": 500
          },
          "primaryCta": {
            "type": "string",
            "minLength": 0,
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
          "stamp": {
            "type": "string",
            "minLength": 0,
            "maxLength": 100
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
          "layoutVariant": {
            "type": "string",
            "enum": [
              "split",
              "centered"
            ]
          }
        },
        "required": [],
        "additionalProperties": false
      },
      "defaultProps": {},
      "editor": [
        {
          "id": "eyebrow",
          "path": "props.eyebrow",
          "control": "text",
          "label": "eyebrow"
        },
        {
          "id": "headline",
          "path": "props.headline",
          "control": "textarea",
          "label": "headline"
        },
        {
          "id": "accent_text",
          "path": "props.accentText",
          "control": "text",
          "label": "accent_text"
        },
        {
          "id": "headline_suffix",
          "path": "props.headlineSuffix",
          "control": "text",
          "label": "Headline suffix"
        },
        {
          "id": "description",
          "path": "props.subheadline",
          "control": "textarea",
          "label": "description"
        },
        {
          "id": "primary_cta",
          "path": "props.primaryCta",
          "control": "text",
          "label": "primary_cta"
        },
        {
          "id": "primary_cta_link",
          "path": "props.primaryCtaHref",
          "control": "link",
          "label": "Primary button link"
        },
        {
          "id": "secondary_cta",
          "path": "props.secondaryCta",
          "control": "text",
          "label": "secondary_cta"
        },
        {
          "id": "secondary_cta_link",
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
          "id": "image_alt",
          "path": "props.imageAlt",
          "control": "text",
          "label": "image_alt"
        },
        {
          "id": "hero_stamp",
          "path": "props.stamp",
          "control": "text",
          "label": "Stamp"
        },
        {
          "id": "hero_layout_variant",
          "path": "props.layoutVariant",
          "control": "select",
          "label": "Layout Variant",
          "options": [
            "split",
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
            "maxLength": 180
          },
          "paragraphs": {
            "type": "array",
            "items": {
              "type": "object",
              "properties": {
                "id": {
                  "type": "string",
                  "minLength": 1,
                  "maxLength": 40
                },
                "body": {
                  "type": "string",
                  "minLength": 0,
                  "maxLength": 1000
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
          "label": "about_title"
        },
        {
          "id": "about_paragraphs_json",
          "path": "props.paragraphs",
          "control": "collection",
          "label": "About paragraph",
          "collection": {
            "itemLabel": "About paragraph",
            "idKey": "id",
            "minItems": 0,
            "maxItems": 12,
            "itemDefaults": {
              "body": "We started Solstice with a vintage 5kg drum roaster and a simple promise: zero syrups, zero shortcuts, and full transparency with the farmers who grow our cherries."
            },
            "itemFields": [
              {
                "id": "body",
                "path": "body",
                "label": "body",
                "control": "textarea",
                "maxLength": 1000
              }
            ]
          }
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
              "value": "100%",
              "label": "Traceable Arabica"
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
          "label": "About image alt text"
        }
      ]
    },
    {
      "type": "menu",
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
          "subtitle": {
            "type": "string",
            "minLength": 0,
            "maxLength": 300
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
                  "maxLength": 100
                },
                "price": {
                  "type": "string",
                  "minLength": 0,
                  "maxLength": 30
                },
                "description": {
                  "type": "string",
                  "minLength": 0,
                  "maxLength": 600
                },
                "tag": {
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
          "id": "menu_eyebrow",
          "path": "props.eyebrow",
          "control": "text",
          "label": "menu_eyebrow"
        },
        {
          "id": "menu_title",
          "path": "props.title",
          "control": "text",
          "label": "menu_title"
        },
        {
          "id": "menu_subtitle",
          "path": "props.subtitle",
          "control": "textarea",
          "label": "menu_subtitle"
        },
        {
          "id": "menu_items_json",
          "path": "props.items",
          "control": "collection",
          "label": "Menu item",
          "collection": {
            "itemLabel": "Menu item",
            "titleField": "title",
            "idKey": "id",
            "minItems": 0,
            "maxItems": 12,
            "itemDefaults": {
              "title": "Estate Pour-Over Flight",
              "price": "₹340",
              "description": "Tasting flight of two single-estate filter coffees—Ratnagiri Honey Process & Riverdale Natural.",
              "tag": "Single Origin",
              "assetId": "",
              "imageAlt": "Pour over coffee"
            },
            "itemFields": [
              {
                "id": "title",
                "path": "title",
                "label": "title",
                "control": "text",
                "maxLength": 100
              },
              {
                "id": "price",
                "path": "price",
                "label": "price",
                "control": "text",
                "maxLength": 30
              },
              {
                "id": "description",
                "path": "description",
                "label": "description",
                "control": "textarea",
                "maxLength": 600
              },
              {
                "id": "tag",
                "path": "tag",
                "label": "tag",
                "control": "text",
                "maxLength": 60
              },
              {
                "id": "asset_id",
                "path": "assetId",
                "label": "asset Id",
                "control": "image-asset",
                "maxLength": 68
              },
              {
                "id": "image_alt",
                "path": "imageAlt",
                "label": "image Alt",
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
          "subtitle": {
            "type": "string",
            "minLength": 0,
            "maxLength": 300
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
                  "maxLength": 120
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
          "id": "gallery_subtitle",
          "path": "props.subtitle",
          "control": "textarea",
          "label": "gallery_subtitle"
        },
        {
          "id": "gallery_items_json",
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
              "caption": "The Courtyard Patio",
              "assetId": "",
              "imageAlt": "Sunlit cafe seating area",
              "imagePosition": "center"
            },
            "itemFields": [
              {
                "id": "caption",
                "path": "caption",
                "label": "caption",
                "control": "text",
                "maxLength": 120
              },
              {
                "id": "asset_id",
                "path": "assetId",
                "label": "asset Id",
                "control": "image-asset",
                "maxLength": 68
              },
              {
                "id": "image_alt",
                "path": "imageAlt",
                "label": "image Alt",
                "control": "text",
                "maxLength": 180
              },
              {
                "id": "image_position",
                "path": "imagePosition",
                "label": "image Position",
                "control": "select",
                "options": [
                  "center",
                  "top",
                  "bottom",
                  "left",
                  "right"
                ]
              }
            ]
          }
        }
      ]
    },
    {
      "type": "testimonials",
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
                "quote": {
                  "type": "string",
                  "minLength": 0,
                  "maxLength": 700
                },
                "author": {
                  "type": "string",
                  "minLength": 0,
                  "maxLength": 100
                },
                "role": {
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
          "id": "reviews_json",
          "path": "props.items",
          "control": "collection",
          "label": "Testimonial",
          "collection": {
            "itemLabel": "Testimonial",
            "idKey": "id",
            "minItems": 0,
            "maxItems": 12,
            "itemDefaults": {
              "quote": "Hands down the best pour-over in town. The Valencia Orange Cold Brew and cardamom pastry are my Saturday morning ritual.",
              "author": "Kabir S.",
              "role": "Specialty Coffee Enthusiast"
            },
            "itemFields": [
              {
                "id": "quote",
                "path": "quote",
                "label": "quote",
                "control": "textarea",
                "maxLength": 700
              },
              {
                "id": "author",
                "path": "author",
                "label": "author",
                "control": "text",
                "maxLength": 100
              },
              {
                "id": "role",
                "path": "role",
                "label": "role",
                "control": "text",
                "maxLength": 100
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
          "intro": {
            "type": "string",
            "minLength": 0,
            "maxLength": 400
          },
          "address": {
            "type": "string",
            "minLength": 0,
            "maxLength": 240
          },
          "hours": {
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
          "addressLabel": {
            "type": "string",
            "minLength": 0,
            "maxLength": 60
          },
          "hoursLabel": {
            "type": "string",
            "minLength": 0,
            "maxLength": 60
          },
          "directLineLabel": {
            "type": "string",
            "minLength": 0,
            "maxLength": 80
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
          "id": "address",
          "path": "props.address",
          "control": "textarea",
          "label": "address"
        },
        {
          "id": "hours",
          "path": "props.hours",
          "control": "textarea",
          "label": "hours"
        },
        {
          "id": "phone",
          "path": "props.phone",
          "control": "text",
          "label": "phone"
        },
        {
          "id": "email",
          "path": "props.email",
          "control": "text",
          "label": "email"
        },
        {
          "id": "address_label",
          "path": "props.addressLabel",
          "control": "text",
          "label": "address_label"
        },
        {
          "id": "hours_label",
          "path": "props.hoursLabel",
          "control": "text",
          "label": "hours_label"
        },
        {
          "id": "direct_line_label",
          "path": "props.directLineLabel",
          "control": "text",
          "label": "direct_line_label"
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
          "description": {
            "type": "string",
            "minLength": 0,
            "maxLength": 400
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
          "typeLabel": {
            "type": "string",
            "minLength": 0,
            "maxLength": 50
          },
          "dateLabel": {
            "type": "string",
            "minLength": 0,
            "maxLength": 60
          },
          "notesLabel": {
            "type": "string",
            "minLength": 0,
            "maxLength": 80
          },
          "namePlaceholder": {
            "type": "string",
            "minLength": 0,
            "maxLength": 100
          },
          "phonePlaceholder": {
            "type": "string",
            "minLength": 0,
            "maxLength": 60
          },
          "datePlaceholder": {
            "type": "string",
            "minLength": 0,
            "maxLength": 120
          },
          "notesPlaceholder": {
            "type": "string",
            "minLength": 0,
            "maxLength": 200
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
                  "maxLength": 100
                },
                "value": {
                  "type": "string",
                  "minLength": 0,
                  "maxLength": 60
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
          "id": "form_eyebrow",
          "path": "props.eyebrow",
          "control": "text",
          "label": "form_eyebrow"
        },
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
          "id": "submit_label",
          "path": "props.submitButtonLabel",
          "control": "text",
          "label": "submit_label"
        },
        {
          "id": "success_message",
          "path": "props.successMessage",
          "control": "textarea",
          "label": "success_message"
        },
        {
          "id": "name_label",
          "path": "props.nameLabel",
          "control": "text",
          "label": "name_label"
        },
        {
          "id": "phone_label",
          "path": "props.phoneLabel",
          "control": "text",
          "label": "phone_label"
        },
        {
          "id": "type_label",
          "path": "props.typeLabel",
          "control": "text",
          "label": "type_label"
        },
        {
          "id": "date_label",
          "path": "props.dateLabel",
          "control": "text",
          "label": "date_label"
        },
        {
          "id": "notes_label",
          "path": "props.notesLabel",
          "control": "text",
          "label": "notes_label"
        },
        {
          "id": "name_placeholder",
          "path": "props.namePlaceholder",
          "control": "text",
          "label": "name_placeholder"
        },
        {
          "id": "phone_placeholder",
          "path": "props.phonePlaceholder",
          "control": "text",
          "label": "phone_placeholder"
        },
        {
          "id": "date_placeholder",
          "path": "props.datePlaceholder",
          "control": "text",
          "label": "date_placeholder"
        },
        {
          "id": "notes_placeholder",
          "path": "props.notesPlaceholder",
          "control": "text",
          "label": "notes_placeholder"
        },
        {
          "id": "type_options",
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
              "title": "Weekend Brunch Table (4+ Guests)",
              "value": "Weekend brunch table"
            },
            "itemFields": [
              {
                "id": "title",
                "path": "title",
                "label": "title",
                "control": "text",
                "maxLength": 100
              },
              {
                "id": "value",
                "path": "value",
                "label": "value",
                "control": "text",
                "maxLength": 60
              }
            ]
          }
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
          },
          "socialLinks": {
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
                  "maxLength": 100
                },
                "url": {
                  "type": "string",
                  "minLength": 0,
                  "maxLength": 500
                },
                "tag": {
                  "type": "string",
                  "minLength": 0,
                  "maxLength": 60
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
          "id": "copyright",
          "path": "props.copyrightText",
          "control": "text",
          "label": "copyright"
        },
        {
          "id": "social_links_json",
          "path": "props.socialLinks",
          "control": "collection",
          "label": "Social link",
          "collection": {
            "itemLabel": "Social link",
            "titleField": "title",
            "idKey": "id",
            "minItems": 0,
            "maxItems": 12,
            "itemDefaults": {
              "title": "Instagram",
              "url": "#",
              "tag": "instagram"
            },
            "itemFields": [
              {
                "id": "title",
                "path": "title",
                "label": "title",
                "control": "text",
                "maxLength": 100
              },
              {
                "id": "url",
                "path": "url",
                "label": "url",
                "control": "textarea",
                "maxLength": 500
              },
              {
                "id": "tag",
                "path": "tag",
                "label": "tag",
                "control": "text",
                "maxLength": 60
              }
            ]
          }
        }
      ]
    }
  ]
});
