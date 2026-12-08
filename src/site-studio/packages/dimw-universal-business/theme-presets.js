// Package-owned palette collection. Existing documents retain the original CSS defaults.
export const PALETTES=Object.freeze({
  "lavender": {
    "label": "Signature Lavender",
    "canvas": "#FAF8F5",
    "surface": "#FFFFFF",
    "soft": "#F4F1FA",
    "lavender": "#E8E9FB",
    "accent": "#6268D8",
    "accentDark": "#4D54BF",
    "ink": "#24243A",
    "muted": "#68687D",
    "border": "#E8E5EF"
  },
  "navy": {
    "label": "Corporate Navy",
    "canvas": "#F5F7FC",
    "surface": "#FFFFFF",
    "soft": "#E9EEF8",
    "lavender": "#DDE6F5",
    "accent": "#315591",
    "accentDark": "#244372",
    "ink": "#192C46",
    "muted": "#4F6078",
    "border": "#D2DBE8"
  },
  "terracotta": {
    "label": "Artisan Terracotta",
    "canvas": "#FFF8F2",
    "surface": "#FFFFFF",
    "soft": "#F9ECE0",
    "lavender": "#F4DED0",
    "accent": "#9B4F34",
    "accentDark": "#783921",
    "ink": "#3F2B24",
    "muted": "#70574B",
    "border": "#E8D4C5"
  },
  "forest": {
    "label": "Forest Heritage",
    "canvas": "#F5F7F0",
    "surface": "#FFFFFF",
    "soft": "#E8EFE0",
    "lavender": "#DDE9D2",
    "accent": "#3E643F",
    "accentDark": "#315132",
    "ink": "#24392A",
    "muted": "#526550",
    "border": "#D8E2D3"
  },
  "slate": {
    "label": "Modern Slate",
    "canvas": "#F6F7F8",
    "surface": "#FFFFFF",
    "soft": "#EEF0F3",
    "lavender": "#DFE4EA",
    "accent": "#43546B",
    "accentDark": "#334359",
    "ink": "#242D39",
    "muted": "#566473",
    "border": "#DCE2E8"
  },
  "plum": {
    "label": "Boutique Plum",
    "canvas": "#FAF4FA",
    "surface": "#FFFFFF",
    "soft": "#F0E5F2",
    "lavender": "#E9D9EE",
    "accent": "#795286",
    "accentDark": "#5C3C69",
    "ink": "#38263F",
    "muted": "#6C5475",
    "border": "#E2D1E7"
  }
});
export function paletteVariables(document){const id=document?.metadata?.theme?.preset;if(typeof id!=="string"||!Object.hasOwn(PALETTES,id))return undefined;const p=PALETTES[id];return {"--dimw-canvas":p.canvas,"--dimw-surface":p.surface,"--dimw-soft":p.soft,"--dimw-lavender":p.lavender,"--dimw-primary":p.accent,"--dimw-primary-dark":p.accentDark,"--dimw-ink":p.ink,"--dimw-muted":p.muted,"--dimw-border":p.border};}
