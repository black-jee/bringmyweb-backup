// Package-owned palette collection. Existing documents retain the original CSS defaults.
export const PALETTES=Object.freeze({
  "emerald": {
    "label": "Signature Emerald",
    "canvas": "#F5F8F5",
    "surface": "#FFFFFF",
    "soft": "#EDF4EF",
    "lavender": "#D7F2E3",
    "accent": "#0D8055",
    "accentDark": "#096746",
    "ink": "#10231B",
    "muted": "#52635A",
    "border": "#DCE7E0"
  },
  "indigo": {
    "label": "Indigo Strategy",
    "canvas": "#F5F6FF",
    "surface": "#FFFFFF",
    "soft": "#EAECFF",
    "lavender": "#DDE2FF",
    "accent": "#454CB1",
    "accentDark": "#343A91",
    "ink": "#202447",
    "muted": "#545B83",
    "border": "#D9DCF1"
  },
  "copper": {
    "label": "Copper Creative",
    "canvas": "#FFF8F2",
    "surface": "#FFFFFF",
    "soft": "#F8EDE3",
    "lavender": "#F2DFCD",
    "accent": "#A04C29",
    "accentDark": "#7C3A20",
    "ink": "#3F2A24",
    "muted": "#70584B",
    "border": "#E7D5C5"
  },
  "cyan": {
    "label": "Digital Cyan",
    "canvas": "#F0F8FA",
    "surface": "#FFFFFF",
    "soft": "#E2F1F4",
    "lavender": "#D0E8ED",
    "accent": "#146B81",
    "accentDark": "#0D5264",
    "ink": "#173741",
    "muted": "#4B6670",
    "border": "#D0E1E5"
  },
  "violet": {
    "label": "Violet Innovation",
    "canvas": "#FAF6FF",
    "surface": "#FFFFFF",
    "soft": "#F0E8FC",
    "lavender": "#E9DDF8",
    "accent": "#7351A6",
    "accentDark": "#593B87",
    "ink": "#38274E",
    "muted": "#6C5B7B",
    "border": "#E2D6EE"
  },
  "graphite": {
    "label": "Graphite Studio",
    "canvas": "#F6F7F8",
    "surface": "#FFFFFF",
    "soft": "#E9EBEE",
    "lavender": "#DDE1E6",
    "accent": "#3D4655",
    "accentDark": "#293240",
    "ink": "#202630",
    "muted": "#56616E",
    "border": "#D9DDE3"
  }
});
export function paletteVariables(document){const id=document?.metadata?.theme?.preset;if(typeof id!=="string"||!Object.hasOwn(PALETTES,id))return undefined;const p=PALETTES[id];return {"--dimw-canvas":p.canvas,"--dimw-surface":p.surface,"--dimw-soft":p.soft,"--dimw-lavender":p.lavender,"--dimw-primary":p.accent,"--dimw-primary-dark":p.accentDark,"--dimw-ink":p.ink,"--dimw-muted":p.muted,"--dimw-border":p.border};}
