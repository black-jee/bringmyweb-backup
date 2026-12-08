// Package-owned palette collection. Existing documents retain the original CSS defaults.
export const PALETTES=Object.freeze({
  "blue": {
    "label": "Academic Blue",
    "canvas": "#F8FAFC",
    "surface": "#FFFFFF",
    "soft": "#EFF6FF",
    "lavender": "#DBEAFE",
    "accent": "#2563EB",
    "accentDark": "#1D4ED8",
    "ink": "#0F172A",
    "muted": "#475569",
    "border": "#E2E8F0"
  },
  "teal": {
    "label": "Campus Teal",
    "canvas": "#F2FAF9",
    "surface": "#FFFFFF",
    "soft": "#E2F3F0",
    "lavender": "#D3EBE5",
    "accent": "#176B64",
    "accentDark": "#12554F",
    "ink": "#183A37",
    "muted": "#4D6B66",
    "border": "#D0E4DF"
  },
  "maroon": {
    "label": "Heritage Maroon",
    "canvas": "#FFF8F7",
    "surface": "#FFFFFF",
    "soft": "#F7E9E7",
    "lavender": "#F1DAD8",
    "accent": "#923C49",
    "accentDark": "#732B37",
    "ink": "#41272D",
    "muted": "#75565C",
    "border": "#E8D5D8"
  },
  "gold": {
    "label": "Golden Academy",
    "canvas": "#FFFBF0",
    "surface": "#FFFFFF",
    "soft": "#F9F0D9",
    "lavender": "#F3E7C3",
    "accent": "#85601A",
    "accentDark": "#674812",
    "ink": "#3C3220",
    "muted": "#6F6045",
    "border": "#E9DEC4"
  },
  "purple": {
    "label": "Scholars Violet",
    "canvas": "#F8F6FF",
    "surface": "#FFFFFF",
    "soft": "#EFE9FD",
    "lavender": "#E4DAF8",
    "accent": "#6548A6",
    "accentDark": "#4E3687",
    "ink": "#30234B",
    "muted": "#63547B",
    "border": "#E0D8EE"
  },
  "green": {
    "label": "Growth Green",
    "canvas": "#F5FAF2",
    "surface": "#FFFFFF",
    "soft": "#EAF3E1",
    "lavender": "#DDECD2",
    "accent": "#48733B",
    "accentDark": "#355B2C",
    "ink": "#263B24",
    "muted": "#52674F",
    "border": "#D9E5D4"
  }
});
export function paletteVariables(document){const id=document?.metadata?.theme?.preset;if(typeof id!=="string"||!Object.hasOwn(PALETTES,id))return undefined;const p=PALETTES[id];return {"--dimw-canvas":p.canvas,"--dimw-surface":p.surface,"--dimw-soft":p.soft,"--dimw-lavender":p.lavender,"--dimw-primary":p.accent,"--dimw-primary-dark":p.accentDark,"--dimw-ink":p.ink,"--dimw-muted":p.muted,"--dimw-border":p.border};}
