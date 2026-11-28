// Compatibility export kept in sync with the package's canonical starter document.
export const VIBE_CARD_DEFAULT_DOCUMENT = Object.freeze({
  "site": {
    "title": "Vibe Card — Creator & Digital Educator",
    "description": "A compact creator profile with featured content, useful links and a clear contact path."
  },
  "sections": [
    {
      "id": "sec_profile",
      "type": "profile",
      "enabled": true,
      "props": {
        "name": "Riya Sharma",
        "nicheTag": "Design Educator & Creator",
        "bio": "Helping creators build thoughtful digital products, useful systems and clear online experiences.",
        "avatarAssetId": "",
        "instagramUrl": "https://instagram.com/",
        "youtubeUrl": "https://youtube.com/",
        "xUrl": "",
        "whatsappNumber": ""
      }
    },
    {
      "id": "sec_spotlight",
      "type": "spotlight",
      "enabled": true,
      "props": {
        "badge": "Featured Drop",
        "title": "CreatorOS — Content & Brand Kit",
        "description": "A practical collection of planning resources, content prompts and brand tools. Replace this sample with your own offer and details.",
        "ctaLabel": "Explore the featured resource",
        "ctaUrl": "#sec_inquiry",
        "imageAssetId": ""
      }
    },
    {
      "id": "sec_links",
      "type": "links",
      "enabled": true,
      "props": {
        "title": "Explore my work",
        "items": [
          {
            "id": "link_video",
            "title": "Latest video breakdown",
            "description": "A sample destination for your newest video or tutorial.",
            "url": "https://youtube.com/",
            "label": "Watch"
          },
          {
            "id": "link_session",
            "title": "Work with me",
            "description": "Share details about a consultation or collaboration.",
            "url": "#sec_inquiry",
            "label": "Enquire"
          },
          {
            "id": "link_resource",
            "title": "Free starter resource",
            "description": "Link to a useful download, guide or resource.",
            "url": "#sec_inquiry",
            "label": "Explore"
          }
        ]
      }
    },
    {
      "id": "sec_gallery",
      "type": "gallery",
      "enabled": true,
      "props": {
        "title": "Recent snapshots & drops",
        "handle": "@riyasharma",
        "items": [
          {
            "id": "gallery_ui",
            "title": "UI Kit",
            "description": "A sample design snapshot.",
            "url": "#sec_spotlight"
          },
          {
            "id": "gallery_studio",
            "title": "Studio notes",
            "description": "A sample behind-the-scenes snapshot.",
            "url": "#sec_spotlight"
          },
          {
            "id": "gallery_growth",
            "title": "Growth notes",
            "description": "A sample learning snapshot.",
            "url": "#sec_spotlight"
          }
        ]
      }
    },
    {
      "id": "sec_inquiry",
      "type": "inquiry",
      "enabled": true,
      "props": {
        "headline": "Let’s connect",
        "subtext": "Have a question, collaboration idea or project in mind? Choose a contact method below.",
        "email": "",
        "whatsappNumber": "",
        "whatsappMessage": "Hi! I would like to connect."
      }
    }
  ],
  "registration": {
    "fields": []
  },
  "metadata": {
    "locale": "en-IN",
    "templatePackageId": "tpl_vibe_card_v1",
    "templatePackageVersion": "1.0.0",
    "theme": {
      "preset": "violet",
      "overrides": {},
      "displayFont": "Plus Jakarta Sans",
      "bodyFont": "Inter"
    }
  }
});
