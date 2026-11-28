// Compatibility export kept in sync with the package's canonical strict JSON schema.
export const SERENE_STUDIO_MANIFEST = Object.freeze({
  "packageId": "tpl_serene_studio_v1",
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
        "label": "About"
      },
      {
        "sectionType": "services",
        "label": "Services"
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
    "color": {
      "canvas": "#FAF8F5",
      "surface": "#FFFFFF",
      "subtle": "#F3F0FA",
      "accentMuted": "#E6E8FA",
      "primary": "#5B63D3",
      "primaryHover": "#4850B8",
      "secondary": "#8E7CC3",
      "textPrimary": "#1E1F35",
      "textSecondary": "#525470",
      "borderSubtle": "#E4E2EE",
      "error": "#C83E4D",
      "success": "#2E7D5B"
    },
    "font": {
      "heading": "\"Plus Jakarta Sans\", sans-serif",
      "body": "Inter, sans-serif"
    },
    "radius": {
      "small": "8px",
      "medium": "16px",
      "large": "24px",
      "pill": "9999px"
    },
    "layout": {
      "containerMax": "1200px",
      "sectionPaddingDesktop": "88px",
      "sectionPaddingMobile": "56px",
      "mobileBreakpoint": "768px"
    }
  },
  "simpleEditing": {
    "contractVersion": 1,
    "capabilities": {
      "sectionOrdering": true
    },
    "sections": [
      {
        "sectionType": "header",
        "label": "Brand"
      },
      {
        "sectionType": "hero",
        "label": "Home"
      },
      {
        "sectionType": "about",
        "label": "About"
      },
      {
        "sectionType": "services",
        "label": "Services"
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
        "label": "Contact"
      },
      {
        "sectionType": "enquiry_form",
        "label": "Enquiry"
      },
      {
        "sectionType": "footer",
        "label": "Footer"
      }
    ],
    "rendererBindings": [
      {
        "sectionType": "header",
        "fieldId": "brand_name",
        "path": "props.brandName"
      },
      {
        "sectionType": "header",
        "fieldId": "logo",
        "path": "props.logoAssetId"
      },
      {
        "sectionType": "header",
        "fieldId": "logo_alt",
        "path": "props.logoAltText"
      },
      {
        "sectionType": "header",
        "fieldId": "cta_label",
        "path": "props.ctaLabel"
      },
      {
        "sectionType": "header",
        "fieldId": "cta_link",
        "path": "props.ctaHref"
      },
      {
        "sectionType": "header",
        "fieldId": "navigation_items",
        "path": "props.navItems.@{itemId}.title"
      },
      {
        "sectionType": "header",
        "fieldId": "navigation_items",
        "path": "props.navItems.@{itemId}.url"
      },
      {
        "sectionType": "hero",
        "fieldId": "eyebrow",
        "path": "props.eyebrow"
      },
      {
        "sectionType": "hero",
        "fieldId": "headline",
        "path": "props.headline"
      },
      {
        "sectionType": "hero",
        "fieldId": "subheadline",
        "path": "props.subheadline"
      },
      {
        "sectionType": "hero",
        "fieldId": "primary_cta",
        "path": "props.primaryCtaLabel"
      },
      {
        "sectionType": "hero",
        "fieldId": "primary_cta_link",
        "path": "props.primaryCtaHref"
      },
      {
        "sectionType": "hero",
        "fieldId": "art_title",
        "path": "props.artTitle"
      },
      {
        "sectionType": "hero",
        "fieldId": "art_subtitle",
        "path": "props.artSubtitle"
      },
      {
        "sectionType": "about",
        "fieldId": "eyebrow",
        "path": "props.eyebrow"
      },
      {
        "sectionType": "about",
        "fieldId": "title",
        "path": "props.title"
      },
      {
        "sectionType": "about",
        "fieldId": "body",
        "path": "props.body"
      },
      {
        "sectionType": "about",
        "fieldId": "highlights",
        "path": "props.highlights.@{itemId}.value"
      },
      {
        "sectionType": "about",
        "fieldId": "highlights",
        "path": "props.highlights.@{itemId}.label"
      },
      {
        "sectionType": "services",
        "fieldId": "title",
        "path": "props.title"
      },
      {
        "sectionType": "services",
        "fieldId": "subtitle",
        "path": "props.subtitle"
      },
      {
        "sectionType": "services",
        "fieldId": "items",
        "path": "props.items.@{itemId}.assetId"
      },
      {
        "sectionType": "services",
        "fieldId": "items",
        "path": "props.items.@{itemId}.altText"
      },
      {
        "sectionType": "services",
        "fieldId": "items",
        "path": "props.items.@{itemId}.title"
      },
      {
        "sectionType": "services",
        "fieldId": "items",
        "path": "props.items.@{itemId}.description"
      },
      {
        "sectionType": "services",
        "fieldId": "items",
        "path": "props.items.@{itemId}.priceOrMeta"
      },
      {
        "sectionType": "services",
        "fieldId": "items",
        "path": "props.items.@{itemId}.label"
      },
      {
        "sectionType": "gallery",
        "fieldId": "title",
        "path": "props.title"
      },
      {
        "sectionType": "gallery",
        "fieldId": "images",
        "path": "props.images.@{itemId}.assetId"
      },
      {
        "sectionType": "gallery",
        "fieldId": "images",
        "path": "props.images.@{itemId}.altText"
      },
      {
        "sectionType": "gallery",
        "fieldId": "images",
        "path": "props.images.@{itemId}.caption"
      },
      {
        "sectionType": "testimonials",
        "fieldId": "title",
        "path": "props.title"
      },
      {
        "sectionType": "testimonials",
        "fieldId": "items",
        "path": "props.items.@{itemId}.quote"
      },
      {
        "sectionType": "testimonials",
        "fieldId": "items",
        "path": "props.items.@{itemId}.authorName"
      },
      {
        "sectionType": "testimonials",
        "fieldId": "items",
        "path": "props.items.@{itemId}.authorRole"
      },
      {
        "sectionType": "contact_info",
        "fieldId": "title",
        "path": "props.title"
      },
      {
        "sectionType": "contact_info",
        "fieldId": "address",
        "path": "props.addressLine"
      },
      {
        "sectionType": "contact_info",
        "fieldId": "phone",
        "path": "props.phone"
      },
      {
        "sectionType": "contact_info",
        "fieldId": "email",
        "path": "props.email"
      },
      {
        "sectionType": "contact_info",
        "fieldId": "business_hours",
        "path": "props.businessHours.@{itemId}.days"
      },
      {
        "sectionType": "contact_info",
        "fieldId": "business_hours",
        "path": "props.businessHours.@{itemId}.hours"
      },
      {
        "sectionType": "contact_info",
        "fieldId": "note_title",
        "path": "props.noteTitle"
      },
      {
        "sectionType": "contact_info",
        "fieldId": "note_body",
        "path": "props.noteBody"
      },
      {
        "sectionType": "enquiry_form",
        "fieldId": "title",
        "path": "props.title"
      },
      {
        "sectionType": "enquiry_form",
        "fieldId": "description",
        "path": "props.description"
      },
      {
        "sectionType": "enquiry_form",
        "fieldId": "button_label",
        "path": "props.submitButtonLabel"
      },
      {
        "sectionType": "enquiry_form",
        "fieldId": "success_message",
        "path": "props.successMessage"
      },
      {
        "sectionType": "enquiry_form",
        "fieldId": "name_label",
        "path": "props.nameLabel"
      },
      {
        "sectionType": "enquiry_form",
        "fieldId": "name_placeholder",
        "path": "props.namePlaceholder"
      },
      {
        "sectionType": "enquiry_form",
        "fieldId": "phone_label",
        "path": "props.phoneLabel"
      },
      {
        "sectionType": "enquiry_form",
        "fieldId": "phone_placeholder",
        "path": "props.phonePlaceholder"
      },
      {
        "sectionType": "enquiry_form",
        "fieldId": "email_label",
        "path": "props.emailLabel"
      },
      {
        "sectionType": "enquiry_form",
        "fieldId": "email_placeholder",
        "path": "props.emailPlaceholder"
      },
      {
        "sectionType": "enquiry_form",
        "fieldId": "message_label",
        "path": "props.messageLabel"
      },
      {
        "sectionType": "enquiry_form",
        "fieldId": "message_placeholder",
        "path": "props.messagePlaceholder"
      },
      {
        "sectionType": "footer",
        "fieldId": "tagline",
        "path": "props.tagline"
      },
      {
        "sectionType": "footer",
        "fieldId": "copyright",
        "path": "props.copyrightText"
      },
      {
        "sectionType": "footer",
        "fieldId": "social_links",
        "path": "props.socialLinks.@{itemId}.title"
      },
      {
        "sectionType": "footer",
        "fieldId": "social_links",
        "path": "props.socialLinks.@{itemId}.url"
      }
    ]
  },
  "assetPurposes": [
    "logo",
    "hero",
    "about",
    "service",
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
      "type": "header",
      "required": true,
      "singleton": true,
      "propsSchema": {
        "type": "object",
        "properties": {
          "brandName": {
            "type": "string",
            "minLength": 1,
            "maxLength": 40
          },
          "logoAssetId": {
            "type": "string",
            "minLength": 0,
            "maxLength": 68
          },
          "logoAltText": {
            "type": "string",
            "minLength": 0,
            "maxLength": 120
          },
          "ctaLabel": {
            "type": "string",
            "minLength": 0,
            "maxLength": 20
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
                  "minLength": 1,
                  "maxLength": 70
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
          },
          "showCta": {
            "type": "boolean"
          }
        },
        "required": [],
        "additionalProperties": false
      },
      "defaultProps": {
        "brandName": "Serene Studio",
        "ctaLabel": "Book Now",
        "ctaHref": "#sec_enquiry",
        "showCta": true,
        "navItems": []
      },
      "editor": [
        {
          "id": "brand_name",
          "path": "props.brandName",
          "control": "text"
        },
        {
          "id": "logo",
          "path": "props.logoAssetId",
          "control": "image-asset"
        },
        {
          "id": "logo_alt",
          "path": "props.logoAltText",
          "control": "text"
        },
        {
          "id": "cta_label",
          "path": "props.ctaLabel",
          "control": "text"
        },
        {
          "id": "cta_link",
          "path": "props.ctaHref",
          "control": "link"
        },
        {
          "id": "navigation_items",
          "path": "props.navItems",
          "control": "collection",
          "collection": {
            "itemLabel": "Navigation item",
            "titleField": "title",
            "idKey": "id",
            "minItems": 0,
            "maxItems": 12,
            "itemDefaults": {
              "title": "About",
              "url": "#sec_about"
            },
            "itemFields": [
              {
                "id": "title",
                "path": "title",
                "label": "title",
                "control": "text",
                "maxLength": 70
              },
              {
                "id": "url",
                "path": "url",
                "label": "url",
                "control": "textarea",
                "maxLength": 500
              }
            ]
          },
          "label": "Navigation item"
        },
        {
          "id": "show_cta",
          "path": "props.showCta",
          "control": "toggle"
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
            "maxLength": 35
          },
          "headline": {
            "type": "string",
            "minLength": 5,
            "maxLength": 90
          },
          "subheadline": {
            "type": "string",
            "minLength": 15,
            "maxLength": 240
          },
          "primaryCtaLabel": {
            "type": "string",
            "minLength": 1,
            "maxLength": 25
          },
          "primaryCtaHref": {
            "type": "string",
            "minLength": 0,
            "maxLength": 500
          },
          "artTitle": {
            "type": "string",
            "minLength": 0,
            "maxLength": 90
          },
          "artSubtitle": {
            "type": "string",
            "minLength": 0,
            "maxLength": 100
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
        "eyebrow": "WELCOME",
        "headline": "Thoughtful services, designed around you.",
        "subheadline": "A calm, welcoming space for personal attention and considered care.",
        "primaryCtaLabel": "Send an enquiry",
        "primaryCtaHref": "#sec_enquiry",
        "artTitle": "Space to feel well.",
        "artSubtitle": "Personal · Thoughtful · Calm"
      },
      "editor": [
        {
          "id": "eyebrow",
          "path": "props.eyebrow",
          "control": "text"
        },
        {
          "id": "headline",
          "path": "props.headline",
          "control": "textarea"
        },
        {
          "id": "subheadline",
          "path": "props.subheadline",
          "control": "textarea"
        },
        {
          "id": "primary_cta",
          "path": "props.primaryCtaLabel",
          "control": "text"
        },
        {
          "id": "primary_cta_link",
          "path": "props.primaryCtaHref",
          "control": "link"
        },
        {
          "id": "art_title",
          "path": "props.artTitle",
          "control": "text"
        },
        {
          "id": "art_subtitle",
          "path": "props.artSubtitle",
          "control": "text"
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
      "required": false,
      "singleton": true,
      "propsSchema": {
        "type": "object",
        "properties": {
          "eyebrow": {
            "type": "string",
            "minLength": 0,
            "maxLength": 35
          },
          "title": {
            "type": "string",
            "minLength": 1,
            "maxLength": 70
          },
          "body": {
            "type": "string",
            "minLength": 0,
            "maxLength": 800
          },
          "highlights": {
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
                  "maxLength": 100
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
            "maxItems": 3
          }
        },
        "required": [],
        "additionalProperties": false
      },
      "defaultProps": {
        "eyebrow": "",
        "highlights": [],
        "title": "A little about us",
        "body": "We believe great service starts with listening."
      },
      "editor": [
        {
          "id": "eyebrow",
          "path": "props.eyebrow",
          "control": "text"
        },
        {
          "id": "title",
          "path": "props.title",
          "control": "text"
        },
        {
          "id": "body",
          "path": "props.body",
          "control": "textarea"
        },
        {
          "id": "highlights",
          "path": "props.highlights",
          "control": "collection",
          "collection": {
            "itemLabel": "Highlight",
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
                "label": "value",
                "control": "text",
                "maxLength": 100
              },
              {
                "id": "label",
                "path": "label",
                "label": "label",
                "control": "text",
                "maxLength": 100
              }
            ]
          },
          "label": "Highlight"
        }
      ]
    },
    {
      "type": "services",
      "required": true,
      "singleton": true,
      "propsSchema": {
        "type": "object",
        "properties": {
          "title": {
            "type": "string",
            "minLength": 1,
            "maxLength": 70
          },
          "subtitle": {
            "type": "string",
            "minLength": 0,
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
                  "maxLength": 70
                },
                "description": {
                  "type": "string",
                  "minLength": 0,
                  "maxLength": 500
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
                  "maxLength": 120
                },
                "priceOrMeta": {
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
        "title": "Our services",
        "subtitle": "Thoughtful support for what matters to you.",
        "items": [
          {
            "id": "srv_1",
            "title": "Personal Consultation",
            "description": "A one-to-one session tailored to your goals.",
            "label": "By appointment"
          },
          {
            "id": "srv_2",
            "title": "Guided Session",
            "description": "Practical guidance in a calm, welcoming setting.",
            "label": "45 minutes"
          },
          {
            "id": "srv_3",
            "title": "Ongoing Support",
            "description": "A considered plan to help you move forward.",
            "label": "Enquire for details"
          }
        ]
      },
      "editor": [
        {
          "id": "title",
          "path": "props.title",
          "control": "text"
        },
        {
          "id": "subtitle",
          "path": "props.subtitle",
          "control": "textarea"
        },
        {
          "id": "items",
          "path": "props.items",
          "control": "collection",
          "collection": {
            "itemLabel": "Service",
            "titleField": "title",
            "idKey": "id",
            "minItems": 0,
            "maxItems": 12,
            "itemDefaults": {
              "title": "Personal Consultation",
              "description": "A one-to-one session tailored to your goals.",
              "label": "By appointment",
              "assetId": "",
              "altText": "",
              "priceOrMeta": ""
            },
            "itemFields": [
              {
                "id": "title",
                "path": "title",
                "label": "title",
                "control": "text",
                "maxLength": 70
              },
              {
                "id": "description",
                "path": "description",
                "label": "description",
                "control": "textarea",
                "maxLength": 500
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
                "maxLength": 120
              },
              {
                "id": "price_or_meta",
                "path": "priceOrMeta",
                "label": "price Or Meta",
                "control": "text",
                "maxLength": 100
              }
            ]
          },
          "label": "Service"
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
            "minLength": 1,
            "maxLength": 70
          },
          "images": {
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
        "title": "A look inside",
        "images": []
      },
      "editor": [
        {
          "id": "title",
          "path": "props.title",
          "control": "text"
        },
        {
          "id": "images",
          "path": "props.images",
          "control": "collection",
          "collection": {
            "itemLabel": "Gallery image",
            "titleField": "caption",
            "idKey": "id",
            "minItems": 0,
            "maxItems": 12,
            "itemDefaults": {
              "caption": "",
              "assetId": "",
              "altText": ""
            },
            "itemFields": [
              {
                "id": "caption",
                "path": "caption",
                "label": "caption",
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
                "maxLength": 120
              }
            ]
          },
          "label": "Gallery image"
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
          "title": {
            "type": "string",
            "minLength": 1,
            "maxLength": 70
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
                  "maxLength": 500
                },
                "authorName": {
                  "type": "string",
                  "minLength": 0,
                  "maxLength": 80
                },
                "authorRole": {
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
            "maxItems": 12
          }
        },
        "required": [],
        "additionalProperties": false
      },
      "defaultProps": {
        "title": "Kind words",
        "items": []
      },
      "editor": [
        {
          "id": "title",
          "path": "props.title",
          "control": "text"
        },
        {
          "id": "items",
          "path": "props.items",
          "control": "collection",
          "collection": {
            "itemLabel": "Testimonial",
            "idKey": "id",
            "minItems": 0,
            "maxItems": 12,
            "itemDefaults": {
              "quote": "",
              "authorName": "",
              "authorRole": ""
            },
            "itemFields": [
              {
                "id": "quote",
                "path": "quote",
                "label": "quote",
                "control": "textarea",
                "maxLength": 500
              },
              {
                "id": "author_name",
                "path": "authorName",
                "label": "author Name",
                "control": "text",
                "maxLength": 80
              },
              {
                "id": "author_role",
                "path": "authorRole",
                "label": "author Role",
                "control": "text",
                "maxLength": 80
              }
            ]
          },
          "label": "Testimonial"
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
            "maxLength": 60
          },
          "addressLine": {
            "type": "string",
            "minLength": 1,
            "maxLength": 160
          },
          "phone": {
            "type": "string",
            "minLength": 1,
            "maxLength": 20
          },
          "email": {
            "type": "string",
            "minLength": 1,
            "maxLength": 254
          },
          "businessHours": {
            "type": "array",
            "items": {
              "type": "object",
              "properties": {
                "id": {
                  "type": "string",
                  "minLength": 1,
                  "maxLength": 40
                },
                "days": {
                  "type": "string",
                  "minLength": 1,
                  "maxLength": 60
                },
                "hours": {
                  "type": "string",
                  "minLength": 1,
                  "maxLength": 80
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
          "noteTitle": {
            "type": "string",
            "minLength": 0,
            "maxLength": 100
          },
          "noteBody": {
            "type": "string",
            "minLength": 0,
            "maxLength": 160
          }
        },
        "required": [],
        "additionalProperties": false
      },
      "defaultProps": {
        "title": "Visit or contact us",
        "addressLine": "Add your business address",
        "phone": "+91 00000 00000",
        "email": "hello@example.com",
        "businessHours": [],
        "noteTitle": "We would love to hear from you",
        "noteBody": "Let’s make a plan that works for you."
      },
      "editor": [
        {
          "id": "title",
          "path": "props.title",
          "control": "text"
        },
        {
          "id": "address",
          "path": "props.addressLine",
          "control": "textarea"
        },
        {
          "id": "phone",
          "path": "props.phone",
          "control": "text"
        },
        {
          "id": "email",
          "path": "props.email",
          "control": "text"
        },
        {
          "id": "business_hours",
          "path": "props.businessHours",
          "control": "collection",
          "collection": {
            "itemLabel": "Business hours",
            "idKey": "id",
            "minItems": 0,
            "maxItems": 12,
            "itemDefaults": {
              "days": "",
              "hours": ""
            },
            "itemFields": [
              {
                "id": "days",
                "path": "days",
                "label": "days",
                "control": "text",
                "maxLength": 60
              },
              {
                "id": "hours",
                "path": "hours",
                "label": "hours",
                "control": "text",
                "maxLength": 80
              }
            ]
          },
          "label": "Business hours"
        },
        {
          "id": "note_title",
          "path": "props.noteTitle",
          "control": "text"
        },
        {
          "id": "note_body",
          "path": "props.noteBody",
          "control": "textarea"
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
            "maxLength": 60
          },
          "description": {
            "type": "string",
            "minLength": 0,
            "maxLength": 160
          },
          "submitButtonLabel": {
            "type": "string",
            "minLength": 1,
            "maxLength": 25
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
          "messageLabel": {
            "type": "string",
            "minLength": 0,
            "maxLength": 60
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
          "emailPlaceholder": {
            "type": "string",
            "minLength": 0,
            "maxLength": 100
          },
          "messagePlaceholder": {
            "type": "string",
            "minLength": 0,
            "maxLength": 180
          }
        },
        "required": [],
        "additionalProperties": false
      },
      "defaultProps": {
        "title": "Send an enquiry",
        "description": "Tell us how we can help.",
        "submitButtonLabel": "Send enquiry",
        "successMessage": "Thank you. Your enquiry has been received.",
        "nameLabel": "Full name",
        "phoneLabel": "Phone number",
        "emailLabel": "Email address",
        "messageLabel": "How can we help?",
        "namePlaceholder": "Your name",
        "phonePlaceholder": "+91",
        "emailPlaceholder": "you@example.com",
        "messagePlaceholder": "Tell us a little about what you need"
      },
      "editor": [
        {
          "id": "title",
          "path": "props.title",
          "control": "text"
        },
        {
          "id": "description",
          "path": "props.description",
          "control": "textarea"
        },
        {
          "id": "button_label",
          "path": "props.submitButtonLabel",
          "control": "text"
        },
        {
          "id": "success_message",
          "path": "props.successMessage",
          "control": "textarea"
        },
        {
          "id": "name_label",
          "path": "props.nameLabel",
          "control": "text"
        },
        {
          "id": "phone_label",
          "path": "props.phoneLabel",
          "control": "text"
        },
        {
          "id": "email_label",
          "path": "props.emailLabel",
          "control": "text"
        },
        {
          "id": "message_label",
          "path": "props.messageLabel",
          "control": "text"
        },
        {
          "id": "name_placeholder",
          "path": "props.namePlaceholder",
          "control": "text"
        },
        {
          "id": "phone_placeholder",
          "path": "props.phonePlaceholder",
          "control": "text"
        },
        {
          "id": "email_placeholder",
          "path": "props.emailPlaceholder",
          "control": "text"
        },
        {
          "id": "message_placeholder",
          "path": "props.messagePlaceholder",
          "control": "text"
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
          "tagline": {
            "type": "string",
            "minLength": 0,
            "maxLength": 100
          },
          "copyrightText": {
            "type": "string",
            "minLength": 1,
            "maxLength": 80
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
                  "minLength": 1,
                  "maxLength": 70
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
      "defaultProps": {
        "tagline": "Thoughtful service, personal attention.",
        "copyrightText": "© 2026 Serene Studio. All rights reserved.",
        "socialLinks": []
      },
      "editor": [
        {
          "id": "tagline",
          "path": "props.tagline",
          "control": "text"
        },
        {
          "id": "copyright",
          "path": "props.copyrightText",
          "control": "text"
        },
        {
          "id": "social_links",
          "path": "props.socialLinks",
          "control": "collection",
          "collection": {
            "itemLabel": "Social link",
            "titleField": "title",
            "idKey": "id",
            "minItems": 0,
            "maxItems": 12,
            "itemDefaults": {
              "title": "",
              "url": ""
            },
            "itemFields": [
              {
                "id": "title",
                "path": "title",
                "label": "title",
                "control": "text",
                "maxLength": 70
              },
              {
                "id": "url",
                "path": "url",
                "label": "url",
                "control": "textarea",
                "maxLength": 500
              }
            ]
          },
          "label": "Social link"
        }
      ]
    }
  ]
});
