// Compatibility export kept in sync with the package's canonical starter document.
export const MAISON_VELOUR_DEFAULT_DOCUMENT = Object.freeze({
  "registration": {
    "fields": []
  },
  "metadata": {
    "theme": {
      "preset": "rose",
      "overrides": {},
      "displayFont": "Cormorant Garamond",
      "bodyFont": "DM Sans"
    }
  },
  "site": {
    "title": "Maison Velour — Artisanal Patisserie & Floral Cake Studio",
    "description": "Handcrafted wedding cakes, artisanal pastries and botanical bouquets."
  },
  "sections": [
    {
      "id": "sec_announcement",
      "type": "announcement",
      "enabled": true,
      "props": {
        "text": "Thoughtfully made cakes, pastries and florals for your special moments"
      }
    },
    {
      "id": "sec_header",
      "type": "header",
      "enabled": true,
      "props": {
        "brandName": "Maison Velour",
        "navItems": [
          {
            "id": "nav_craft",
            "title": "Our Craft",
            "href": "#sec_about"
          },
          {
            "id": "nav_menu",
            "title": "Signature Menu",
            "href": "#sec_creations"
          },
          {
            "id": "nav_gallery",
            "title": "Lookbook",
            "href": "#sec_gallery"
          },
          {
            "id": "nav_reviews",
            "title": "Love Notes",
            "href": "#sec_testimonials"
          },
          {
            "id": "nav_contact",
            "title": "Visit Boutique",
            "href": "#sec_contact_info"
          }
        ],
        "ctaLabel": "Order Custom Cake",
        "ctaHref": "#sec_enquiry"
      }
    },
    {
      "id": "sec_hero",
      "type": "hero",
      "enabled": true,
      "props": {
        "eyebrow": "Parisian Patisserie & Floral Atelier",
        "headline": "Beautifully made creations for life’s sweetest celebrations.",
        "description": "Discover thoughtfully prepared cakes, delicate pastries and floral details, made to bring a little more joy to your celebrations.",
        "primaryCta": "Book a Tasting Box",
        "primaryCtaHref": "#sec_enquiry",
        "secondaryCta": "Explore Signature Menu",
        "secondaryCtaHref": "#sec_creations",
        "assetId": "",
        "imageAlt": "Artisanal berry and floral layered cake",
        "badgeTitle": "Made with care",
        "badgeCaption": "Created for your special moments"
      }
    },
    {
      "id": "sec_about",
      "type": "about",
      "enabled": true,
      "props": {
        "eyebrow": "Our Heritage",
        "title": "Where French pastry technique meets botanical romance.",
        "paragraphOne": "We believe every celebration deserves something thoughtful. Explore our cakes, pastries and carefully considered details, created to make your moments feel special.",
        "paragraphTwo": "Tell us about your occasion, preferred flavours and style. We will be happy to discuss ideas and help you plan a creation that feels right for you.",
        "assetId": "",
        "imageAlt": "Pastry chef decorating bespoke cake with berries",
        "stats": []
      }
    },
    {
      "id": "sec_creations",
      "type": "creations",
      "enabled": true,
      "props": {
        "eyebrow": "Signature Offerings",
        "title": "Curated Cakes & Florals",
        "subtitle": "Explore the possibilities and ask us about a creation made for your occasion.",
        "items": [
          {
            "id": "creation_wedding",
            "title": "Couture Wedding & Tiered Cakes",
            "description": "Custom multi-tiered centerpieces adorned with hand-piped lambeth lace, fresh garden roses, and berry ganache fillings.",
            "price": "Ask for a quote",
            "imageAlt": "Tiered wedding cake with roses",
            "assetId": "",
            "ctaLabel": "Request details",
            "ctaHref": "#sec_enquiry"
          },
          {
            "id": "creation_dessert",
            "title": "Parisian Dessert & Macaron Boxes",
            "description": "Assorted boxes of raspberry-rose macarons, pistachio choux pastries, and Belgian ruby chocolate truffles for gifting.",
            "price": "Ask for a quote",
            "imageAlt": "Artisanal berry tarts and macarons",
            "assetId": "",
            "ctaLabel": "Request details",
            "ctaHref": "#sec_enquiry"
          },
          {
            "id": "creation_floral",
            "title": "Cake & Floral Table Styling",
            "description": "Complete dessert table curation with matching blush peonies, crimson ranunculus arrangements, and luxury linen rentals.",
            "price": "Ask for a quote",
            "imageAlt": "Luxury pink and crimson floral bouquet",
            "assetId": "",
            "ctaLabel": "Request details",
            "ctaHref": "#sec_enquiry"
          }
        ]
      }
    },
    {
      "id": "sec_gallery",
      "type": "gallery",
      "enabled": true,
      "props": {
        "eyebrow": "Atelier Lookbook",
        "title": "Recent Celebrations",
        "items": [
          {
            "id": "gallery_velvet",
            "caption": "Raspberry Velvet Torte",
            "imageAlt": "Raspberry velvet cake slice",
            "assetId": ""
          },
          {
            "id": "gallery_bouquet",
            "caption": "Bridal Peony Bouquet",
            "imageAlt": "Blush pink floral bouquet",
            "assetId": ""
          },
          {
            "id": "gallery_macaron",
            "caption": "Rosewater Macaron Tower",
            "imageAlt": "Macaron tower",
            "assetId": ""
          }
        ]
      }
    },
    {
      "id": "sec_testimonials",
      "type": "testimonials",
      "enabled": false,
      "props": {
        "eyebrow": "Client Love Notes",
        "title": "Sweet Memories Shared",
        "items": []
      }
    },
    {
      "id": "sec_contact_info",
      "type": "contact_info",
      "enabled": true,
      "props": {
        "eyebrow": "Visit the Patisserie",
        "title": "Tasting & Pickup Lounge",
        "intro": "Share your location and contact details so customers can reach you. You can also receive custom requests through the enquiry form.",
        "addressLabel": "Boutique Address",
        "orderDeskLabel": "Direct Order Desk",
        "phoneLabel": "Phone / WhatsApp:",
        "emailLabel": "Email:",
        "hoursLabel": "Opening Hours",
        "address": "",
        "phone": "",
        "email": "",
        "hours": ""
      }
    },
    {
      "id": "sec_enquiry",
      "type": "enquiry_form",
      "enabled": true,
      "props": {
        "title": "Custom Cake & Floral Enquiry",
        "description": "We recommend booking custom tiered cakes 7–14 days in advance.",
        "submitButtonLabel": "Request Tasting & Quote",
        "successMessage": "Thank you. Your enquiry has been received.",
        "nameLabel": "Your Full Name *",
        "phoneLabel": "WhatsApp Number *",
        "emailLabel": "Email address (optional)",
        "typeLabel": "Creation Type",
        "dateLabel": "Celebration Date *",
        "notesLabel": "Flavor Preferences, Guest Count & Theme Details *",
        "typeOptions": [
          {
            "id": "type_wedding",
            "title": "Couture Wedding / Tiered Cake"
          },
          {
            "id": "type_celebration",
            "title": "Birthday / Anniversary Cake"
          },
          {
            "id": "type_hamper",
            "title": "Parisian Macaron & Gift Hampers"
          },
          {
            "id": "type_floral",
            "title": "Cake + Floral Table Styling"
          }
        ],
        "namePlaceholder": "e.g. Natasha Roy",
        "phonePlaceholder": "+91 98765 43210",
        "emailPlaceholder": "Your email address",
        "notesPlaceholder": "e.g. guest count, flavours and theme details"
      }
    },
    {
      "id": "sec_footer",
      "type": "footer",
      "enabled": true,
      "props": {
        "brandName": "Maison Velour",
        "tagline": "Artisanal Patisserie & Botanical Cake Studio.",
        "copyrightText": "© 2026 Maison Velour. All rights reserved.",
        "paletteVisible": true
      }
    }
  ]
});
