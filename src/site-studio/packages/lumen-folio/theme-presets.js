export const LUMEN_FOLIO_PALETTES = Object.freeze({
  indigo: { label: "Indigo Studio", tokens: { canvas:"#FAF9F6", surface:"#FFFFFF", ink:"#18181B", muted:"#71717A", border:"#E4E4E7", accent:"#3B5BDB" } },
  graphite: { label: "Graphite", tokens: { canvas:"#F4F4F5", surface:"#FFFFFF", ink:"#18181B", muted:"#52525B", border:"#D4D4D8", accent:"#52525B" } },
  ocean: { label: "Coastal Blue", tokens: { canvas:"#F4FAFC", surface:"#FFFFFF", ink:"#153444", muted:"#58717D", border:"#D6E8EF", accent:"#167A9A" } },
  forest: { label: "Forest Green", tokens: { canvas:"#F6F8F4", surface:"#FFFFFF", ink:"#1D3025", muted:"#5E7064", border:"#DCE6DD", accent:"#39734F" } },
  violet: { label: "Creative Violet", tokens: { canvas:"#F8F6FC", surface:"#FFFFFF", ink:"#261F35", muted:"#716681", border:"#E6DFF0", accent:"#7954B8" } },
  ember: { label: "Warm Ember", tokens: { canvas:"#FBF7F2", surface:"#FFFFFF", ink:"#33251E", muted:"#79665B", border:"#EADFD5", accent:"#B65B35" } }
});
export const LUMEN_FOLIO_FONT_OPTIONS = Object.freeze({
  display: ["Plus Jakarta Sans", "Inter", "DM Sans", "Manrope", "Georgia", "system-ui"],
  body: ["Inter", "DM Sans", "Manrope", "Arial", "Georgia", "system-ui"]
});
export function resolveLumenFolioTheme(theme = {}) {
  const selected = LUMEN_FOLIO_PALETTES[theme.preset] || LUMEN_FOLIO_PALETTES.indigo;
  const tokens = { ...selected.tokens };
  for (const [key,value] of Object.entries(theme.overrides || {})) {
    if (Object.prototype.hasOwnProperty.call(tokens,key) && typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value)) tokens[key]=value;
  }
  return {
    preset: LUMEN_FOLIO_PALETTES[theme.preset] ? theme.preset : "indigo",
    overrides: theme.overrides && typeof theme.overrides === "object" ? theme.overrides : {},
    tokens,
    displayFont: LUMEN_FOLIO_FONT_OPTIONS.display.includes(theme.displayFont) ? theme.displayFont : "Plus Jakarta Sans",
    bodyFont: LUMEN_FOLIO_FONT_OPTIONS.body.includes(theme.bodyFont) ? theme.bodyFont : "Inter"
  };
}
