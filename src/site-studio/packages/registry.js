import { createTemplatePackageRegistry } from "./template-package-contract.js";
import BIO_STUDIO_SCHEMA from "./bio-studio/schema.json";
import BIO_STUDIO_DEFAULT_DATA from "./bio-studio/default-data.json";
import BioStudioTemplate from "./bio-studio/Template.jsx";
import UniversalSimpleTemplateEditor from "../editor/UniversalSimpleTemplateEditor.jsx";
import SERENE_STUDIO_SCHEMA from "./serene-studio/schema.json";
import SERENE_STUDIO_DEFAULT_DATA from "./serene-studio/default-data.json";
import SereneStudioTemplate from "./serene-studio/Template.jsx";
import SOLSTICE_ROASTERY_SCHEMA from "./solstice-roastery/schema.json";
import SOLSTICE_ROASTERY_DEFAULT_DATA from "./solstice-roastery/default-data.json";
import SolsticeRoasteryTemplate from "./solstice-roastery/Template.jsx";
import BHAVISHYA_RESIDENCES_SCHEMA from "./bhavishya-residences/schema.json";
import BHAVISHYA_RESIDENCES_DEFAULT_DATA from "./bhavishya-residences/default-data.json";
import BhavishyaResidencesTemplate from "./bhavishya-residences/Template.jsx";
import MAISON_VELOUR_SCHEMA from "./maison-velour/schema.json";
import MAISON_VELOUR_DEFAULT_DATA from "./maison-velour/default-data.json";
import MaisonVelourTemplate from "./maison-velour/Template.jsx";
import LUMEN_FOLIO_SCHEMA from "./lumen-folio/schema.json";
import LUMEN_FOLIO_DEFAULT_DATA from "./lumen-folio/default-data.json";
import LumenFolioTemplate from "./lumen-folio/Template.jsx";
import VIBE_CARD_SCHEMA from "./vibe-card/schema.json";
import VIBE_CARD_DEFAULT_DATA from "./vibe-card/default-data.json";
import VibeCardTemplate from "./vibe-card/Template.jsx";
import UNIVERSAL_BUSINESS_SCHEMA from "./dimw-universal-business/schema.json";
import UNIVERSAL_BUSINESS_DEFAULT_DATA from "./dimw-universal-business/default-data.json";
import UniversalBusinessTemplate from "./dimw-universal-business/Template.jsx";
import LEADFLOW_SCHEMA from "./leadflow-digital-agency/schema.json";
import LEADFLOW_DEFAULT_DATA from "./leadflow-digital-agency/default-data.json";
import LeadFlowDigitalAgencyTemplate from "./leadflow-digital-agency/Template.jsx";
import SKILLBRIDGE_SCHEMA from "./skillbridge-education/schema.json";
import SKILLBRIDGE_DEFAULT_DATA from "./skillbridge-education/default-data.json";
import SkillBridgeEducationTemplate from "./skillbridge-education/Template.jsx";
import { IMPORTED_WEBSITE_MANIFEST } from "./imported-website/manifest.js";
import { IMPORTED_WEBSITE_DEFAULT_DOCUMENT } from "./imported-website/default-document.js";
import ImportedWebsiteRenderer from "../renderer/ImportedWebsiteRenderer.jsx";
import ImportedWebsiteEditor from "../editor/ImportedWebsiteEditor.jsx";


// Packages are listed here only after their manifest, starter document,
// renderer and editor satisfy the shared Site Studio package contract.
export const SITE_STUDIO_TEMPLATE_REGISTRY = createTemplatePackageRegistry([
  {
    manifest: SERENE_STUDIO_SCHEMA,
    defaultDocument: SERENE_STUDIO_DEFAULT_DATA,
    metadata: {
      id: SERENE_STUDIO_SCHEMA.packageId,
      version: SERENE_STUDIO_SCHEMA.packageVersion,
      name: "Serene Studio",
      description: "A calm, polished website for independent studios and service businesses.",
      category: "Business",
      tier: "free",
      tags: ["studio", "services", "portfolio", "consulting"],
      useCases: ["Creative studio", "Consulting", "Wellness"],
      status: "retired"
    },
    preview: {
      stylesheets: ["./packages/serene-studio/theme.css", "./packages/serene-studio/serene-studio.css"],
      fontStylesheet: "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap"
    },
    Renderer: SereneStudioTemplate,
    Editor: UniversalSimpleTemplateEditor
  },
  {
    manifest: SOLSTICE_ROASTERY_SCHEMA,
    defaultDocument: SOLSTICE_ROASTERY_DEFAULT_DATA,
    metadata: {
      id: SOLSTICE_ROASTERY_SCHEMA.packageId,
      version: SOLSTICE_ROASTERY_SCHEMA.packageVersion,
      name: "Solstice Roastery & Bakehouse",
      description: "A tactile, coastal-inspired café website for specialty coffee, craft food and hospitality businesses.",
      category: "Food & Hospitality",
      tier: "free",
      tags: ["cafe", "restaurant", "bakery", "coffee"],
      useCases: ["Cafe", "Bakery", "Restaurant"],
      status: "retired"
    },
    preview: {
      stylesheets: ["./packages/solstice-roastery/solstice-roastery.css"],
      fontStylesheet: "https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;700&family=Syne:wght@600;700;800&display=swap"
    },
    Renderer: SolsticeRoasteryTemplate,
    Editor: UniversalSimpleTemplateEditor
  },
  {
    manifest: IMPORTED_WEBSITE_MANIFEST,
    defaultDocument: IMPORTED_WEBSITE_DEFAULT_DOCUMENT,
    metadata: {
      id: IMPORTED_WEBSITE_MANIFEST.packageId,
      version: IMPORTED_WEBSITE_MANIFEST.packageVersion,
      name: "Import Your HTML",
      description: "Bring an existing HTML and CSS website into Site Studio and turn it into an editable draft.",
      category: "Imported",
      tier: "free",
      tags: ["html-import", "custom-website", "source-conversion"],
      useCases: ["Bring an existing HTML website into Site Studio"],
      status: "retired"
    },
    preview: { stylesheets: ["./packages/imported-website/imported-website.css"] },
    Renderer: ImportedWebsiteRenderer,
    Editor: ImportedWebsiteEditor
  },
  {
    manifest: BHAVISHYA_RESIDENCES_SCHEMA,
    defaultDocument: BHAVISHYA_RESIDENCES_DEFAULT_DATA,
    metadata: {
      id: BHAVISHYA_RESIDENCES_SCHEMA.packageId,
      version: BHAVISHYA_RESIDENCES_SCHEMA.packageVersion,
      name: "Bhavishya Residences",
      description: "An editorial residential website with an editable collection, gallery, FAQ and enquiry flow.",
      category: "Real Estate",
      tier: "free",
      tags: ["residences", "real-estate", "luxury", "property"],
      useCases: ["Residential project", "Property collection", "Real estate showcase"],
      status: "retired"
    },
    preview: {
      stylesheets: ["./packages/bhavishya-residences/bhavishya-residences.css"],
      fontStylesheet: "https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@400;500;600&family=DM+Sans:wght@400;500;600;700&display=swap"
    },
    Renderer: BhavishyaResidencesTemplate,
    Editor: UniversalSimpleTemplateEditor
  }
  ,
  {
    manifest: MAISON_VELOUR_SCHEMA,
    defaultDocument: MAISON_VELOUR_DEFAULT_DATA,
    metadata: {
      id: MAISON_VELOUR_SCHEMA.packageId,
      version: MAISON_VELOUR_SCHEMA.packageVersion,
      name: "Maison Velour",
      description: "An editorial patisserie and floral atelier website with bespoke cake enquiries.",
      category: "Food & Hospitality",
      tier: "free",
      tags: ["patisserie", "bakery", "cakes", "florals", "wedding"],
      useCases: ["Patisserie", "Cake studio", "Bakery", "Floral atelier"],
      status: "retired"
    },
    preview: {
      stylesheets: ["./packages/maison-velour/maison-velour.css"],
      fontStylesheet: "https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,600;0,700;1,600&family=DM+Sans:opsz,wght@9..40,400;9..40,500;9..40,600;9..40,700&display=swap"
    },
    Renderer: MaisonVelourTemplate,
    Editor: UniversalSimpleTemplateEditor
  }
  ,
  {
    manifest: LUMEN_FOLIO_SCHEMA,
    defaultDocument: LUMEN_FOLIO_DEFAULT_DATA,
    metadata: {
      id: LUMEN_FOLIO_SCHEMA.packageId,
      version: LUMEN_FOLIO_SCHEMA.packageVersion,
      name: "Lumen Folio",
      description: "A crisp, editorial portfolio for independent designers, developers and creative teams.",
      category: "Portfolio & Creators",
      tier: "free",
      tags: ["portfolio", "creator", "designer", "developer", "creative"],
      useCases: ["Independent designer", "Developer portfolio", "Creative studio", "Consultant"],
      status: "retired"
    },
    preview: {
      stylesheets: ["./packages/lumen-folio/lumen-folio.css"],
      fontStylesheet: "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@400;500&family=Plus+Jakarta+Sans:wght@600;700&display=swap"
    },
    Renderer: LumenFolioTemplate,
    Editor: UniversalSimpleTemplateEditor
  }
  ,{
    manifest: VIBE_CARD_SCHEMA,
    defaultDocument: VIBE_CARD_DEFAULT_DATA,
    metadata: {
      id: VIBE_CARD_SCHEMA.packageId,
      version: VIBE_CARD_SCHEMA.packageVersion,
      name: "Vibe Card",
      description: "A mobile-first creator profile with featured content, link cards, a mini gallery and direct contact options.",
      category: "Creators & Bio Links",
      tier: "free",
      tags: ["creator", "bio-link", "influencer", "educator", "social-links"],
      useCases: ["Creator profile", "Digital educator", "Influencer link page", "Personal brand"],
      status: "retired"
    },
    preview: {
      stylesheets: ["./packages/vibe-card/vibe-card.css"],
      fontStylesheet: "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@600;700;800&display=swap"
    },
    Renderer: VibeCardTemplate,
    Editor: UniversalSimpleTemplateEditor
  }
,
  {
    manifest: UNIVERSAL_BUSINESS_SCHEMA,
    defaultDocument: UNIVERSAL_BUSINESS_DEFAULT_DATA,
    metadata: {
      id: UNIVERSAL_BUSINESS_SCHEMA.packageId,
      version: UNIVERSAL_BUSINESS_SCHEMA.packageVersion,
      name: "DIMW Universal Business",
      description: "One adaptable, beginner-friendly website for services, shops, creators, hospitality and local businesses.",
      category: "Universal Business",
      tier: "free",
      tags: ["universal", "business", "services", "products", "portfolio", "enquiry"],
      useCases: ["Small business", "Salon", "Restaurant", "Shop", "Freelancer", "Consultant", "Coach", "Photographer", "Events", "Home services"],
      status: "retired"
    },
    preview: {
      stylesheets: ["./packages/dimw-universal-business/styles.css"],
      fontStylesheet: "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@500;600;700;800&display=swap"
    },
    Renderer: UniversalBusinessTemplate
  },
  {
    manifest: LEADFLOW_SCHEMA,
    defaultDocument: LEADFLOW_DEFAULT_DATA,
    metadata: {
      id: LEADFLOW_SCHEMA.packageId,
      version: LEADFLOW_SCHEMA.packageVersion,
      name: "LeadFlow — Digital Agency Edition",
      description: "A conversion-focused digital agency website with editable service, work, trust, pricing and enquiry sections.",
      category: "Digital Marketing",
      tier: "free",
      tags: ["digital-agency", "marketing", "lead-generation", "services", "portfolio", "enquiry"],
      useCases: ["Digital marketing agency", "Growth studio", "Performance marketing", "Creative agency", "Marketing consultant"],
      status: "retired"
    },
    preview: {
      stylesheets: ["./packages/leadflow-digital-agency/styles.css"],
      fontStylesheet: "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@500;600;700;800&display=swap"
    },
    Renderer: LeadFlowDigitalAgencyTemplate
  },
  {
    manifest: SKILLBRIDGE_SCHEMA,
    defaultDocument: SKILLBRIDGE_DEFAULT_DATA,
    metadata: {
      id: SKILLBRIDGE_SCHEMA.packageId,
      version: SKILLBRIDGE_SCHEMA.packageVersion,
      name: "SkillBridge — Education & Coaching",
      description: "An education website with editable courses, fees, faculty profiles and admission enquiries.",
      category: "Education & Coaching",
      tier: "free",
      tags: ["education", "coaching", "courses", "tutoring", "admissions"],
      useCases: ["Coaching institute", "Private tutor", "Training centre", "Education academy"],
      status: "active"
    },
    preview: {
      stylesheets: ["./packages/skillbridge-education/styles.css"],
      fontStylesheet: "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@500;600;700;800&display=swap"
    },
    Renderer: SkillBridgeEducationTemplate
  }
,
  {
    manifest: BIO_STUDIO_SCHEMA,
    defaultDocument: BIO_STUDIO_DEFAULT_DATA,
    metadata: {
      id: BIO_STUDIO_SCHEMA.packageId,
      version: BIO_STUDIO_SCHEMA.packageVersion,
      name: "BioStudio — Instagram Storefront",
      description: "A mobile-first link-in-bio storefront for small sellers and creators, with product photos, prices and direct WhatsApp enquiries.",
      category: "Creators & Bio Links",
      tier: "free",
      tags: ["instagram", "bio-link", "products", "whatsapp", "small-business"],
      useCases: ["Instagram seller", "Home bakery", "Jewellery shop", "Makeup artist", "Independent creator"],
      status: "active"
    },
    preview: { stylesheets: ["./packages/bio-studio/styles.css"] },
    Renderer: BioStudioTemplate
  }
]);

export const getSiteStudioTemplate = (packageId) => SITE_STUDIO_TEMPLATE_REGISTRY.get(packageId);
export const listSiteStudioTemplates = (options) => SITE_STUDIO_TEMPLATE_REGISTRY.list(options);

import { createDraftService } from "../drafts/draft-service.js";

/**
 * Resolve a persisted draft's immutable package identity before validating its
 * document. The adapter is read once; the package-specific service then checks
 * package ID, version, schema and document against the registered release.
 */
export async function loadRegisteredTemplateDraft(adapter, draftId) {
  const envelope = await adapter.loadDraft(draftId);
  if (!envelope) return null;
  const templatePackage = SITE_STUDIO_TEMPLATE_REGISTRY.get(envelope.packageId);
  if (!templatePackage) {
    throw new Error("This website uses a template release that is not installed in this Site Studio build.");
  }
  if (envelope.packageVersion !== templatePackage.manifest.packageVersion ||
      envelope.schemaVersion !== templatePackage.manifest.documentSchemaVersion) {
    throw new Error("This website uses a different template version. It cannot be edited until that release is installed.");
  }
  const cachedAdapter = {
    loadDraft: async () => envelope,
    saveDraft: (input) => adapter.saveDraft(input)
  };
  const service = createDraftService(cachedAdapter, templatePackage.manifest);
  const loaded = await service.loadDraft(draftId);
  return { ...loaded, packageId: envelope.packageId, packageVersion: envelope.packageVersion, templatePackage };
}

export function createRegisteredTemplateDraftService(adapter, packageId) {
  const templatePackage = SITE_STUDIO_TEMPLATE_REGISTRY.get(packageId);
  if (!templatePackage) throw new Error("The selected template is not installed.");
  return createDraftService(adapter, templatePackage.manifest);
}
