export const MAISON_VELOUR_THEME_PRESETS = Object.freeze({
  rose: {
    label: "Rose Atelier",
    tokens: { rose100:"#FDB3C2",rose300:"#F891A5",rose500:"#E56D85",rose700:"#BF3853",rose900:"#A41F39",canvas:"#FFF9FA",surface:"#FFFFFF",tint:"#FFF0F3",textPrimary:"#3A0D17",textSecondary:"#6E3B47",border:"#FCD5DD" }
  },
  lavender: {
    label: "Lavender Cream",
    tokens: { rose100:"#DCCCF7",rose300:"#B99AEF",rose500:"#9673D8",rose700:"#704CB5",rose900:"#4D347F",canvas:"#FBF9FF",surface:"#FFFFFF",tint:"#F2ECFF",textPrimary:"#302344",textSecondary:"#665779",border:"#E2D6F7" }
  },
  sage: {
    label: "Sage Garden",
    tokens: { rose100:"#D8E6D6",rose300:"#AFC9AC",rose500:"#7FA27D",rose700:"#527B58",rose900:"#31563B",canvas:"#F8FBF6",surface:"#FFFFFF",tint:"#EDF4EA",textPrimary:"#263A2A",textSecondary:"#5D705F",border:"#D6E4D3" }
  },
  ocean: {
    label: "Coastal Blue",
    tokens: { rose100:"#C8E4EF",rose300:"#91C6DA",rose500:"#579DBB",rose700:"#33728F",rose900:"#204E68",canvas:"#F6FBFD",surface:"#FFFFFF",tint:"#EAF5F9",textPrimary:"#183545",textSecondary:"#4E6A78",border:"#CFE5EE" }
  },
  cocoa: {
    label: "Cocoa & Cream",
    tokens: { rose100:"#E9D8C7",rose300:"#D1B69A",rose500:"#B48D6A",rose700:"#8B6548",rose900:"#60432F",canvas:"#FCF9F5",surface:"#FFFFFF",tint:"#F5EEE6",textPrimary:"#39291F",textSecondary:"#725C4D",border:"#E9D9C9" }
  }
});

export const MAISON_VELOUR_FONT_OPTIONS = Object.freeze({
  display: ["Cormorant Garamond", "Playfair Display", "Lora", "Georgia"],
  body: ["DM Sans", "Manrope", "Arial"]
});

export function resolveMaisonVelourTheme(theme = {}) {
  const selected = MAISON_VELOUR_THEME_PRESETS[theme.preset] || MAISON_VELOUR_THEME_PRESETS.rose;
  const tokens = { ...selected.tokens };
  for (const [key, value] of Object.entries(theme.overrides || {})) {
    if (Object.prototype.hasOwnProperty.call(tokens, key) && typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value)) tokens[key] = value;
  }
  return {
    tokens,
    displayFont: MAISON_VELOUR_FONT_OPTIONS.display.includes(theme.displayFont) ? theme.displayFont : "Cormorant Garamond",
    bodyFont: MAISON_VELOUR_FONT_OPTIONS.body.includes(theme.bodyFont) ? theme.bodyFont : "DM Sans"
  };
}
