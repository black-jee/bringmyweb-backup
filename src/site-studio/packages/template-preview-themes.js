import {DIMW_PALETTES,LEAD_PALETTES} from "./business-creative-presets.js";
import {SKILL_PALETTES} from "./skillbridge-education/design-presets.js";
import { BIO_PALETTES } from "./bio-studio/design-presets.js";
import { MAISON_VELOUR_THEME_PRESETS } from "./maison-velour/theme-presets.js";
import { LUMEN_FOLIO_PALETTES } from "./lumen-folio/theme-presets.js";
import { VIBE_CARD_PALETTES } from "./vibe-card/theme-presets.js";

// Explicit package adapters keep preview controls limited to palettes that the
// corresponding renderer actually understands. New packages opt in here.
const PREVIEW_THEME_ADAPTERS = Object.freeze({
  tpl_dimw_universal_business_v1:{presets:DIMW_PALETTES,swatches:p=>[p.canvas,p.accent,p.ink,p.surface]},
  tpl_leadflow_digital_agency_v1:{presets:LEAD_PALETTES,swatches:p=>[p.canvas,p.accent,p.ink,p.surface]},
  tpl_skillbridge_education_v1:{presets:SKILL_PALETTES,swatches:p=>[p.canvas,p.accent,p.ink,p.surface]},
  tpl_biostudio_v1: { presets: BIO_PALETTES, swatches: p => [p.canvas,p.accent,p.ink,p.surface] },
  tpl_vibe_card_v1: {
    presets: VIBE_CARD_PALETTES,
    swatches: (preset) => [preset.canvas, preset.accent, preset.ink, preset.surface]
  },
  tpl_maison_velour_v1: {
    presets: MAISON_VELOUR_THEME_PRESETS,
    swatches: (preset) => [preset.tokens.rose100, preset.tokens.rose500, preset.tokens.rose900, preset.tokens.canvas]
  },
  tpl_lumen_folio_v1: {
    presets: LUMEN_FOLIO_PALETTES,
    swatches: (preset) => [preset.tokens.canvas, preset.tokens.accent, preset.tokens.ink, preset.tokens.surface]
  }
});

export function getTemplatePreviewPalettes(packageId) {
  const adapter = PREVIEW_THEME_ADAPTERS[packageId];
  if (!adapter) return [];
  return Object.entries(adapter.presets).map(([id, preset]) => ({
    id,
    label: preset.label,
    swatches: adapter.swatches(preset)
  }));
}

export function applyTemplatePreviewPalette(packageId, document, presetId) {
  const adapter = PREVIEW_THEME_ADAPTERS[packageId];
  if (!adapter || !adapter.presets[presetId] || !document) return document;
  return {
    ...document,
    metadata: {
      ...(document.metadata || {}),
      theme: {
        ...(document.metadata?.theme || {}),
        preset: presetId,
        overrides: {}
      }
    }
  };
}
