import { releasedR2Endpoint, resolveMixedAssets } from "./r2-mixed-assets.mjs";
import { collectSiteAssetIds } from "./site-asset-identifiers.js";
import { resolvePublicSiteAssetUrls } from "./site-asset-urls.js";
import React, { useEffect, useMemo, useState } from "react";
import "./public-loading.css";
import { StudioLoadingState } from "./StudioLoadingSkeleton.jsx";
import { publicSupabase } from "../services/supabase/public-client.js";
import { SUPABASE_URL } from "../services/supabase/config.js";
import { getSiteStudioDeploymentAccess } from "./deployment-environment.js";
import SitePublicReviews from "./SitePublicReviews.jsx";

const deploymentEnvironment = String(import.meta.env.VITE_SITE_STUDIO_DEPLOYMENT_ENVIRONMENT || (typeof __VERCEL_ENV__ === "string" ? __VERCEL_ENV__ : "development")).toLowerCase();
const deploymentAccess = getSiteStudioDeploymentAccess({
  deploymentEnvironment,
  supabaseUrl: SUPABASE_URL,
  productionSupabaseUrl: import.meta.env.VITE_SITE_STUDIO_PRODUCTION_SUPABASE_URL,
  productionSchemaReady: import.meta.env.VITE_SITE_STUDIO_PRODUCTION_SCHEMA_READY === "true"
});

const PUBLIC_SITE_LOAD_TIMEOUT_MS = 15000;
const PRIVATE_ASSET_DELIVERY_ENABLED = import.meta.env.VITE_SITE_STUDIO_PRIVATE_ASSET_DELIVERY === "true";
const R2_READ_ENDPOINT = releasedR2Endpoint({ enabled: import.meta.env.VITE_SITE_R2_READ_ENABLED === "true", environment: deploymentEnvironment, supabaseUrl: SUPABASE_URL, privateDelivery: PRIVATE_ASSET_DELIVERY_ENABLED, endpoint: import.meta.env.VITE_SITE_R2_ENDPOINT, productionReady: import.meta.env.VITE_SITE_R2_PRODUCTION_READY === "true", productionSchemaReady: import.meta.env.VITE_SITE_STUDIO_PRODUCTION_SCHEMA_READY === "true", publicEnforcement: import.meta.env.VITE_SITE_PUBLIC_ENTITLEMENT_ENFORCEMENT_ENABLED === "true" });
const PUBLIC_REVIEWS_ENABLED = import.meta.env.VITE_SITE_PUBLIC_REVIEWS_ENABLED === "true";
const PUBLIC_ENQUIRIES_ENABLED = import.meta.env.VITE_SITE_PUBLIC_ENQUIRIES_ENABLED === "true";
const PUBLIC_FORMS_ENABLED = import.meta.env.VITE_SITE_PUBLIC_FORMS_ENABLED === "true";

const rendererLoaders = {
  tpl_serene_studio_v1: () => import("./packages/serene-studio/Template.jsx"),
  tpl_solstice_roastery_v1: () => import("./packages/solstice-roastery/Template.jsx"),
  tpl_maison_velour_v1: () => import("./packages/maison-velour/Template.jsx"),
  tpl_bhavishya_residences_v1: () => import("./packages/bhavishya-residences/Template.jsx"),
  tpl_lumen_folio_v1: () => import("./packages/lumen-folio/Template.jsx"),
  tpl_vibe_card_v1: () => import("./packages/vibe-card/Template.jsx"),
  tpl_dimw_universal_business_v1: () => import("./packages/dimw-universal-business/Template.jsx"),
  tpl_leadflow_digital_agency_v1: () => import("./packages/leadflow-digital-agency/Template.jsx"),
  tpl_skillbridge_education_v1: () => import("./packages/skillbridge-education/Template.jsx"),
  tpl_biostudio_v1: () => import("./packages/bio-studio/Template.jsx"),
  tpl_imported_website_v1: () => import("./renderer/ImportedWebsiteRenderer.jsx")
};

const resolveSiteAssetUrls = (document, projectId) => resolveMixedAssets({
  assetIds: collectSiteAssetIds(document), projectId, endpoint: R2_READ_ENDPOINT,
  resolveLegacy: (legacyDocument, id) => resolvePublicSiteAssetUrls(publicSupabase, legacyDocument, id, { deploymentEnvironment, privateAssetDelivery: PRIVATE_ASSET_DELIVERY_ENABLED, supabaseUrl: SUPABASE_URL })
});

function preloadPublicHeroImage(record, packageId, assetUrls = {}) {
  const heroSection = Array.isArray(record?.document?.sections)
    ? record.document.sections.find((section) => section?.type === "hero" && section.enabled !== false)
    : null;
  const heroAssetId = heroSection?.props?.assetId;
  let src = "";
  let srcSet = "";
  let sizes = "";

  if (heroAssetId && record?.project_id) {
    src = assetUrls[heroAssetId] || "";
  } else if (packageId === "tpl_solstice_roastery_v1") {
    src = "https://images.unsplash.com/photo-1501339847302-ac426a4a7cbb?auto=format&fit=crop&w=900&q=85";
    srcSet = "https://images.unsplash.com/photo-1501339847302-ac426a4a7cbb?auto=format&fit=crop&w=480&q=80 480w, https://images.unsplash.com/photo-1501339847302-ac426a4a7cbb?auto=format&fit=crop&w=720&q=82 720w, https://images.unsplash.com/photo-1501339847302-ac426a4a7cbb?auto=format&fit=crop&w=900&q=85 900w";
    sizes = "(max-width: 820px) 100vw, 50vw";
  }

  if (!src) return;
  const image = new window.Image();
  image.fetchPriority = "high";
  image.decoding = "async";
  if (srcSet) image.srcset = srcSet;
  if (sizes) image.sizes = sizes;
  image.src = src;
}


export default function SiteStudioPublicApp() {
  const pathname = window.location.pathname;
  let slug = "";
  try { slug = decodeURIComponent(pathname.split("/").filter(Boolean)[1] || ""); } catch { slug = ""; }
  const [record, setRecord] = useState(null);
  const [Renderer, setRenderer] = useState(null);
  const [assetUrls, setAssetUrls] = useState({});
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [publicReviews, setPublicReviews] = useState([]);

  useEffect(() => {
    if (!deploymentAccess.allowed) return undefined;
    let active = true;
    let timedOut = false;
    const controller = new AbortController();
    let timeoutId;
    setRecord(null);
    setRenderer(null);
    setAssetUrls({});
    setError("");
    setPublicReviews([]);
    const load = async () => {
      const { data, error: requestError } = await publicSupabase
        .rpc("get_published_site", { p_slug: slug })
        .abortSignal(controller.signal);
      if (requestError) throw requestError;
      if (!data?.length) throw new Error("This website is not published or is unavailable.");
      const nextRecord = data[0];
      const packageId = nextRecord.document?.metadata?.templatePackageId || "tpl_serene_studio_v1";
      const loader = rendererLoaders[packageId];
      if (!loader) throw new Error("This published website uses a template that is not available in this release.");
      const rendererPromise = loader();
      const resolvedAssetUrls = await resolveSiteAssetUrls(nextRecord.document, nextRecord.project_id).catch(() => ({}));
      if (!active || timedOut) return;
      // Start the hero request as soon as its public/signed URL is ready,
      // while the selected renderer chunk can continue downloading.
      preloadPublicHeroImage(nextRecord, packageId, resolvedAssetUrls);
      const rendererModule = await rendererPromise;
      if (!active || timedOut) return;
      setAssetUrls(resolvedAssetUrls);
      if (PUBLIC_REVIEWS_ENABLED) {
        const { data: reviewData } = await publicSupabase.rpc("list_public_site_reviews", { p_slug: slug, p_limit: 20 });
        if (active && !timedOut) setPublicReviews(Array.isArray(reviewData) ? reviewData : []);
      }
      setRecord(nextRecord);
      setRenderer(() => rendererModule.default);
    };
    const timeout = new Promise((_, reject) => {
      timeoutId = window.setTimeout(() => {
        timedOut = true;
        controller.abort();
        reject(new Error("Published website loading timed out."));
      }, PUBLIC_SITE_LOAD_TIMEOUT_MS);
    });
    Promise.race([load(), timeout])
      .catch(() => {
        // Do not expose PostgREST, storage, or module-loader error details to public visitors.
        if (active) setError("This website is unavailable right now. Please try again.");
      })
      .finally(() => window.clearTimeout(timeoutId));
    return () => {
      active = false;
      window.clearTimeout(timeoutId);
      controller.abort();
    };
  }, [slug, attempt]);

  const publishedDocument = useMemo(
    () => record ? { ...record.document, privacyConfig: record.privacy_configs || {} } : null,
    [record]
  );

  if (!deploymentAccess.allowed) {
    const productionPending = deploymentAccess.status === "production-schema-pending";
    return <main className="public-site-state"><h1>{productionPending ? "Website setup is being completed" : "Website temporarily unavailable"}</h1><p>{productionPending ? "This website is not available yet." : "Please try again later."}</p></main>;
  }
  if (error) return (
    <main className="public-site-state" role="alert">
      <h1>Website unavailable</h1>
      <p>{error}</p>
      <button type="button" onClick={() => setAttempt((value) => value + 1)}>Try again</button>
      <a href="/">Company-001</a>
    </main>
  );
  if (!record || !Renderer) return <StudioLoadingState title="Loading your website" description="Preparing the published website and its content…" variant="public"/>;

  const submitEnquiry = async (payload) => {
    if (!PUBLIC_ENQUIRIES_ENABLED) throw new Error("Enquiries are not currently available.");
    const { error: submitError } = await publicSupabase.rpc("submit_site_enquiry", {
      p_slug: slug,
      p_sender_name: payload.sender_name,
      p_sender_email: payload.sender_email || null,
      p_sender_phone: payload.sender_phone || null,
      p_message: payload.message
    });
    if (submitError) throw submitError;
  };


  const submitReview = async (payload) => {
    if (!PUBLIC_REVIEWS_ENABLED) throw new Error("Reviews are not enabled.");
    const { error: submitError } = await publicSupabase.rpc("submit_site_review", {
      p_slug: slug,
      p_author_name: payload.author_name,
      p_author_email: payload.author_email,
      p_rating: payload.rating,
      p_review_text: payload.review_text
    });
    if (submitError) throw submitError;
  };

  const submitUnifiedForm = async (submission) => {
    if (!PUBLIC_FORMS_ENABLED) throw new Error("Form submissions are not currently available.");
    const { error: submitError } = await publicSupabase.rpc("submit_site_form", {
      p_slug: slug,
      p_submission: submission
    });
    if (submitError) throw submitError;
  };

  return (
    <div className="studio-public-site public-site-ready">
      <Renderer document={publishedDocument} preview={false} onSubmitEnquiry={PUBLIC_ENQUIRIES_ENABLED ? submitEnquiry : undefined} onSubmitUnifiedForm={PUBLIC_FORMS_ENABLED ? submitUnifiedForm : undefined} assetUrls={assetUrls} />
      {PUBLIC_REVIEWS_ENABLED ? <SitePublicReviews onSubmitReview={submitReview} reviews={publicReviews} /> : null}
    </div>
  );
}
