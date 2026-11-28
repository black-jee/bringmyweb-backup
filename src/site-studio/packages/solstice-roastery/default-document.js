// Compatibility export kept in sync with the package's canonical starter document.
export const SOLSTICE_ROASTERY_DEFAULT_DOCUMENT = Object.freeze({
  "site": {
    "title": "Solstice Roastery & Bakehouse",
    "description": "Specialty coffee, slow-fermented bakes and a craft kitchen."
  },
  "sections": [
    {
      "id": "sec_announcement",
      "type": "announcement",
      "enabled": true,
      "props": {
        "text": "FRESH SMALL-BATCH ROASTS EVERY TUESDAY & FRIDAY • WALK-INS WELCOME DAILY 7:30 AM – 9:00 PM"
      }
    },
    {
      "id": "sec_header",
      "type": "header",
      "enabled": true,
      "props": {
        "brandName": "Solstice Roastery",
        "logoAssetId": "",
        "logoAltText": "Solstice Roastery",
        "ctaLabel": "Reserve a Table",
        "ctaHref": "#sec_enquiry",
        "navItems": [
          {
            "id": "nav_about",
            "title": "Our Craft",
            "url": "#sec_about"
          },
          {
            "id": "nav_menu",
            "title": "Seasonal Menu",
            "url": "#sec_menu"
          },
          {
            "id": "nav_gallery",
            "title": "The Bakehouse",
            "url": "#sec_gallery"
          },
          {
            "id": "nav_reviews",
            "title": "Community",
            "url": "#sec_testimonials"
          },
          {
            "id": "nav_contact",
            "title": "Visit Us",
            "url": "#sec_contact_info"
          }
        ]
      }
    },
    {
      "id": "sec_hero",
      "type": "hero",
      "enabled": true,
      "props": {
        "eyebrow": "Single-Origin Coffee & Sourdough Kitchen",
        "headline": "Slow-fermented bakes &",
        "accentText": "coastal-roasted",
        "headlineSuffix": "coffee.",
        "subheadline": "An all-day neighborhood café and micro-roastery serving estate-direct Indian pour-overs, wild-yeast pastries, and sunlit brunch plates.",
        "primaryCta": "Explore Today's Menu",
        "primaryCtaHref": "#sec_menu",
        "secondaryCta": "Book Brunch / Events",
        "secondaryCtaHref": "#sec_enquiry",
        "stamp": "★ 4.9 Rated Neighborhood Roastery",
        "assetId": "",
        "imageAlt": "Artisanal coffee and pastries on a sunlit table"
      }
    },
    {
      "id": "sec_about",
      "type": "about",
      "enabled": true,
      "props": {
        "eyebrow": "Our Philosophy",
        "title": "From Chikmagalur estates straight to your morning cup.",
        "paragraphs": [
          {
            "id": "about_1",
            "body": "We started Solstice with a vintage 5kg drum roaster and a simple promise: zero syrups, zero shortcuts, and full transparency with the farmers who grow our cherries."
          },
          {
            "id": "about_2",
            "body": "Every loaf of bread is fermented for 36 hours using organic stoneground flour, baked fresh at dawn to pair with our rotating espresso and cold-brew taps."
          }
        ],
        "stats": [
          {
            "id": "stat_1",
            "value": "100%",
            "label": "Traceable Arabica"
          },
          {
            "id": "stat_2",
            "value": "36 Hrs",
            "label": "Sourdough Ferment"
          },
          {
            "id": "stat_3",
            "value": "Daily",
            "label": "Small-Batch Bakes"
          }
        ],
        "assetId": "",
        "imageAlt": "Barista preparing specialty espresso"
      }
    },
    {
      "id": "sec_menu",
      "type": "menu",
      "enabled": true,
      "props": {
        "eyebrow": "House Favorites",
        "title": "Crafted in Our Kitchen & Bar",
        "subtitle": "Prepared fresh to order using local produce, cultured butter, and house-roasted beans.",
        "items": [
          {
            "id": "menu_1",
            "title": "Estate Pour-Over Flight",
            "price": "₹340",
            "description": "Tasting flight of two single-estate filter coffees—Ratnagiri Honey Process & Riverdale Natural.",
            "tag": "Single Origin",
            "assetId": "",
            "imageAlt": "Pour over coffee"
          },
          {
            "id": "menu_2",
            "title": "Whipped Ricotta & Fig Tartine",
            "price": "₹420",
            "description": "Country sourdough toasted in brown butter, topped with house ricotta, roasted figs, and wildflower honey.",
            "tag": "Chef's Special",
            "assetId": "",
            "imageAlt": "Artisanal sourdough"
          },
          {
            "id": "menu_3",
            "title": "Valencia Orange Cold Brew",
            "price": "₹290",
            "description": "18-hour slow-steeped dark roast infused with fresh-pressed Valencia orange zest and artisanal tonic.",
            "tag": "Refreshing",
            "assetId": "",
            "imageAlt": "Cold brew tonic"
          },
          {
            "id": "menu_4",
            "title": "Sea-Salt Cardamom Kouign-Amann",
            "price": "₹260",
            "description": "Flaky caramelized Breton pastry layered with freshly ground green cardamom pods and flaky sea salt.",
            "tag": "Baked 8 AM",
            "assetId": "",
            "imageAlt": "Cardamom pastry"
          }
        ]
      }
    },
    {
      "id": "sec_gallery",
      "type": "gallery",
      "enabled": true,
      "props": {
        "eyebrow": "Inside Solstice",
        "title": "Warm Corners & Sunlit Tables",
        "subtitle": "Designed for slow mornings, remote work sessions, and weekend catch-ups.",
        "items": [
          {
            "id": "gallery_1",
            "caption": "The Courtyard Patio",
            "assetId": "",
            "imageAlt": "Sunlit cafe seating area",
            "imagePosition": "center"
          },
          {
            "id": "gallery_2",
            "caption": "Brew Bar & Roastery",
            "assetId": "",
            "imageAlt": "Roastery coffee bar",
            "imagePosition": "center"
          },
          {
            "id": "gallery_3",
            "caption": "The Reading Table",
            "assetId": "",
            "imageAlt": "Communal wooden table",
            "imagePosition": "center"
          }
        ]
      }
    },
    {
      "id": "sec_testimonials",
      "type": "testimonials",
      "enabled": true,
      "props": {
        "eyebrow": "Regulars' Notes",
        "title": "Loved by Coffee Purists & Foodies",
        "items": [
          {
            "id": "review_1",
            "quote": "Hands down the best pour-over in town. The Valencia Orange Cold Brew and cardamom pastry are my Saturday morning ritual.",
            "author": "Kabir S.",
            "role": "Specialty Coffee Enthusiast"
          },
          {
            "id": "review_2",
            "quote": "Fast Wi-Fi, plenty of plug points, and a playlist that’s never too loud. Their sourdough tartines are unmatched.",
            "author": "Nandini Rao",
            "role": "Illustrator & Regular"
          },
          {
            "id": "review_3",
            "quote": "We booked their courtyard for a 20-person brunch workshop and the team handled custom menus effortlessly.",
            "author": "Vikramaditya Sen",
            "role": "Community Host"
          }
        ]
      }
    },
    {
      "id": "sec_contact_info",
      "type": "contact_info",
      "enabled": true,
      "props": {
        "eyebrow": "Drop By",
        "title": "Visit the Roastery",
        "intro": "Walk-ins are always welcome for coffee and solo work. For weekend groups of 4+ or private coffee tastings, reserve ahead.",
        "address": "14th Cross, Old Lighthouse Road, Panampilly Nagar, Kochi / Bengaluru",
        "hours": "Tue – Sun: 7:30 AM – 9:30 PM\nMonday: Roastery Maintenance (Closed)",
        "phone": "+91 98450 11223",
        "email": "hello@solsticeroastery.example.com",
        "addressLabel": "Address",
        "hoursLabel": "Kitchen & Bar Hours",
        "directLineLabel": "Direct Line & Wholesale"
      }
    },
    {
      "id": "sec_enquiry",
      "type": "enquiry_form",
      "enabled": true,
      "props": {
        "eyebrow": "Table & Event Booking",
        "title": "Reserve a Table or Wholesale Order",
        "description": "We confirm all table bookings and wholesale bean enquiries via WhatsApp or call within 2 hours.",
        "submitButtonLabel": "Confirm Enquiry",
        "successMessage": "Thank you. Your enquiry has been received.",
        "nameLabel": "Your name *",
        "phoneLabel": "Phone / WhatsApp *",
        "typeLabel": "Enquiry type",
        "dateLabel": "Preferred date & time *",
        "notesLabel": "Special requests / dietary notes",
        "namePlaceholder": "Your name",
        "phonePlaceholder": "+91",
        "datePlaceholder": "e.g. Sunday, 10:30 AM",
        "notesPlaceholder": "Guest count, dietary preferences or event details…",
        "typeOptions": [
          {
            "id": "type_brunch",
            "title": "Weekend Brunch Table (4+ Guests)",
            "value": "Weekend brunch table"
          },
          {
            "id": "type_tasting",
            "title": "Private Coffee Cupping Session",
            "value": "Private coffee tasting"
          },
          {
            "id": "type_wholesale",
            "title": "Wholesale Coffee Beans / Events",
            "value": "Wholesale / events"
          }
        ]
      }
    },
    {
      "id": "sec_footer",
      "type": "footer",
      "enabled": true,
      "props": {
        "brandName": "Solstice Roastery & Bakehouse",
        "tagline": "© 2026 Solstice Craft Hospitality.",
        "copyrightText": "Built on Company-001 Declarative Template Engine.",
        "socialLinks": [
          {
            "id": "social_1",
            "title": "Instagram",
            "url": "#",
            "tag": "instagram"
          },
          {
            "id": "social_2",
            "title": "Zomato / Swiggy",
            "url": "#",
            "tag": "food delivery"
          },
          {
            "id": "social_3",
            "title": "Google Maps",
            "url": "#",
            "tag": "maps"
          }
        ]
      }
    }
  ],
  "registration": {
    "fields": []
  },
  "metadata": {
    "locale": "en-IN",
    "templatePackageId": "tpl_solstice_roastery_v1",
    "templatePackageVersion": "1.0.0"
  }
});
