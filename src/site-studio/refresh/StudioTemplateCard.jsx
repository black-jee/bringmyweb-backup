import React from "react";
import { ArrowRight, Check, ExternalLink } from "lucide-react";
import { resolveTemplateCapabilityLabels } from "../packages/template-capabilities.js";
import { resolveTemplateCover } from "../packages/template-cover-contract.js";
import { getTemplatePreviewPalettes, applyTemplatePreviewPalette } from "../packages/template-preview-themes.js";

export function StudioTemplateCard({ templatePackage, Preview, onPreview, onUse, onPaletteChange, selectedPaletteId, busy, releaseStatus = "checking" }) {
  const { metadata, manifest } = templatePackage;
  const featureLabels = resolveTemplateCapabilityLabels({ manifest, document: templatePackage.defaultDocument });
  const cover = resolveTemplateCover(templatePackage);
  const palettes = getTemplatePreviewPalettes(manifest.packageId);
  const activePaletteId = selectedPaletteId || palettes[0]?.id || "";
  const previewDocument = applyTemplatePreviewPalette(manifest.packageId, templatePackage.defaultDocument, activePaletteId);
  const selectedPalette = palettes.find((palette) => palette.id === activePaletteId);
  return (
    <article className="studio-template-gallery-card" data-template-id={manifest.packageId}>
      <div className="studio-template-gallery-card-art">
        {cover && palettes.length === 0 ? <img className="studio-template-gallery-cover-image" src={cover.src} alt={cover.alt} width={cover.width} height={cover.height} loading="lazy" decoding="async"/> : <Preview templatePackage={templatePackage} document={previewDocument}/>}
        <span className="studio-template-gallery-preview-label">WEBSITE PREVIEW</span>
      </div>
      <div className="studio-template-gallery-card-content">
        <div className="studio-template-gallery-card-meta"><span>{metadata.category}</span><span>{(metadata.tier || "free").toUpperCase()} STARTER</span></div>
        <h3>{metadata.name}</h3>
        <p>{metadata.description}</p>
        {palettes.length > 0 && <div className="studio-template-card-palettes" role="group" aria-label={"Preview colour palettes for " + metadata.name}>
          <div className="studio-template-card-palettes-heading"><strong>Colour palettes</strong><span>{selectedPalette?.label || "Choose a look"}</span></div>
          <div className="studio-template-card-palette-options">{palettes.map((palette) => <button type="button" key={palette.id} className={activePaletteId === palette.id ? "is-active" : ""} onClick={() => onPaletteChange?.(palette.id)} aria-label={"Preview " + palette.label + " palette"} aria-pressed={activePaletteId === palette.id} title={palette.label}>
            <span className="studio-template-card-palette-swatches" aria-hidden="true">{palette.swatches.map((color,index) => <i key={palette.id + "-" + index} style={{backgroundColor:color}}/>)}</span>
            <span className="studio-template-card-palette-name">{palette.label}</span>
          </button>)}</div>
        </div>}
        {Array.isArray(metadata.tags) && metadata.tags.length > 0 ? <div className="studio-template-gallery-tags" aria-label="Template tags">{metadata.tags.slice(0, 4).map((tag) => <span key={tag}>{tag}</span>)}</div> : null}
        {featureLabels.length > 0 ? <div className="studio-template-gallery-card-benefits" aria-label="Included template capabilities">{featureLabels.slice(0, 3).map((feature) => <span key={feature}><Check size={14}/>{feature}</span>)}</div> : null}
        {releaseStatus !== "available" && <p className="studio-template-gallery-release-status" role="status">
          {releaseStatus === "checking" ? "Checking website setup…"
            : releaseStatus === "unverified" ? "Could not verify website setup. Refresh and try again."
              : "Preview available · Website creation is waiting for its database release."}
        </p>}
        <div className="studio-template-gallery-card-actions">
          <button type="button" className="studio-template-gallery-preview" aria-label={"Open full preview of " + metadata.name} onClick={() => onPreview(manifest.packageId, activePaletteId)}>Full preview <ExternalLink size={14}/></button>
          <button type="button" className="studio-template-gallery-use" aria-label={"Create a website with " + metadata.name} onClick={() => onUse(manifest.packageId, previewDocument)} disabled={busy || releaseStatus !== "available"} aria-busy={busy}>{busy ? "Preparing…" : releaseStatus === "checking" ? "Checking…" : releaseStatus === "unverified" ? "Check setup" : releaseStatus === "available" ? "Use template" : "Not ready yet"} <ArrowRight size={15}/></button>
        </div>
      </div>
    </article>
  );
}
