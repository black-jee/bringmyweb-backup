import {SupportThread} from "./intelligent-support/SupportThread.jsx";
import {SUPPORT_THREADS_ENABLED} from "./intelligent-support/support-thread-model.js";
import CustomerHelpGuide from "./intelligent-support/CustomerHelpGuide.jsx";
import { TemplateStartReview, CommercialPriceShowcase } from "./commercial/CommercialPriceShowcase.jsx";
import { CommercialCheckout } from "./commercial/CommercialCheckout.jsx";
import { CommercialBillingHistory } from "./commercial/CommercialBillingHistory.jsx";
import FinancePublish from "./finance-v2/FinancePublish.jsx";
import FinanceHistory,{LegacyHistoryArchive,validateFinanceHistory} from "./finance-v2/FinanceHistory.jsx";
import {useMySitesCardStatus} from "./refresh/use-my-sites-card-status.js";
import {createLatestSiteRead,mapSiteReads,withSitePreviewDeadline,workspaceHistoryProject} from "./refresh/my-sites-read-lifecycle.js";
import FinanceWebsiteAccess from "./finance-v2/FinanceWebsiteAccess.jsx";
import CustomerIdentityPanel,{customerIdentityPreview} from "./finance-v2/CustomerIdentityPanel.jsx";
import {CustomerDiscovery} from "./finance-v2/CustomerDiscovery.jsx";
import FinanceTemplateStart from "./finance-v2/FinanceTemplateStart.jsx";
import {CREATIVE_PACKAGES} from "./packages/business-creative-presets.js";
import {canOpenSiteEnquiries,showSiteResponseInbox} from "./refresh/site-enquiry-access.js";
import {SKILL_PACKAGE} from "./packages/skillbridge-education/design-presets.js";
import {bioRecoveryScope,readBioRecovery,clearBioRecovery,bioTabStorage} from "./packages/bio-studio/draft-recovery.js";
import {validateSiteDocument} from "./schema/validate-site-document.js";
import { BIO_PACKAGE } from "./packages/bio-studio/business-document.js";
import { assertWorkspaceDraftBinding, publicationDraft } from "./workspace-draft-binding.mjs";
import { createWorkspaceLoadScope } from "./workspace-load-scope.mjs";
import { loadR2Thumbnail } from "./r2-thumbnail.mjs";
import { uploadScopedR2Image } from "./r2-editor-upload.mjs";
import { uploadR2SiteImage } from "./r2-upload-client.js";
import { releasedR2Endpoint, resolveMixedAssets } from "./r2-mixed-assets.mjs";
import { collectSiteAssetIds } from "./site-asset-identifiers.js";
import { createR2ImageScope } from "./r2-image-scope.mjs";
import { assertPrivateSiteAssetDelivery, resolveOwnerSiteAssetUrls, resolvePublicSiteAssetUrls } from "./site-asset-urls.js";
import { optimizeSiteImage, IMAGE_ALLOWED_TYPES } from "./site-image-optimization.js";
import { StudioLoadingSkeleton, StudioLoadingState } from "./StudioLoadingSkeleton.jsx";
import React, { lazy, Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { normalizeEntitlement, activeEntitlement, activePaid, trialAction, complimentaryAction, confirmedPublication } from "./entitlement-ui.js";
import {AccessPassPanel} from "./commercial/AccessPassPanel.jsx";
import { selectBlockingTestOrder, isVerifiedHistoricalPayment } from "./test-payment-history.js";
import { attachRefundReviews, canRequestLiveRefundReview, normalizeRefundReason, reviewPresentation, isReviewId } from "./refund-review-ui.js";
import { StudioRefreshShell } from "./refresh/StudioRefreshShell.jsx";
import WebsiteActionDialog from "./reconstruction/WebsiteActionDialog.jsx";
import SiteDeletionDialog from "./refresh/SiteDeletionDialog.jsx";
import {deleteUnusedDraft} from "./refresh/site-deletion-client.js";
import PaymentConsentDialog from "./reconstruction/PaymentConsentDialog.jsx";
import PolicyAcceptanceDialog from "./legal/PolicyAcceptanceDialog.jsx";
import {readPublicationStatus,readPublicationStatuses,publicationPresentation,POLICY_HOLD_MESSAGE,PUBLICATION_CHECK_MESSAGE} from "./legal/publication-recovery.js";
import { ensureLegalAcceptance, legalDraftScope } from "./legal/publishing-policy-review.js";
import RefundReviewDialog from "./reconstruction/RefundReviewDialog.jsx";
import { StudioSiteCard } from "./refresh/StudioSiteCard.jsx";
import { StudioTemplateCard } from "./refresh/StudioTemplateCard.jsx";
import { StudioSitesOverview } from "./refresh/StudioSitesOverview.jsx";
import { StudioTemplateGalleryControls } from "./refresh/StudioTemplateGalleryControls.jsx";
import { StudioWorkspaceAccountMenu } from "./refresh/StudioWorkspaceAccountMenu.jsx";
import {refundUpdatesPreview,useCustomerRefundUpdates} from "./finance-v2/useCustomerRefundUpdates.js";
import {supportRequestKey,clearSupportRequestKey} from "./support-request-key.js";
import PublicWebsiteReport from "./PublicWebsiteReport.jsx";
import {reportIntakeReady} from "./public-report-intake.js";
import EasyEditingTemplateEditor from "./editor/EasyEditingTemplateEditor.jsx";
import SitePrivacySettings from "./forms/SitePrivacySettings.jsx";
import "./forms/unified-responses-inbox.css";
import "./reconstruction/customer-pages.css";
import "./reconstruction/billing-workspace.css";
import BillingWebsiteFocus from "./finance-v2/BillingWebsiteFocus.jsx";
import BillingPaymentCentre from "./finance-v2/BillingPaymentCentre.jsx";
import {BillingPane,BillingSupportEntry} from "./finance-v2/BillingInterior.jsx";
import { ArrowLeft, ArrowRight, ArrowUpRight, Bell, CheckCircle2, ChevronRight, CreditCard, ExternalLink, Globe2, LayoutDashboard, LayoutGrid, List, LogOut, Plus, RefreshCw, Search, Settings, ShieldCheck, Sparkles, X } from "lucide-react";
import { supabase } from "../services/supabase/client.js";
import { SUPABASE_URL } from "../services/supabase/config.js";
import { FREE_PUBLISHING_TRIAL, PUBLISHING_PLANS } from "../../supabase/functions/_shared/site-publishing-plans.js";
import { createSupabaseDraftAdapter } from "./drafts/supabase-draft-adapter.js";
import { SITE_STUDIO_TEMPLATE_REGISTRY, getSiteStudioTemplate, loadRegisteredTemplateDraft, createRegisteredTemplateDraftService } from "./packages/registry.js";
import { getTemplatePreviewPalettes, applyTemplatePreviewPalette } from "./packages/template-preview-themes.js";
import { buildCatalogueSamplePreview, supportsSampleContent } from "./packages/sample-preview.js";
import { TemplateShowcaseCarousel } from "./packages/TemplateShowcaseCarousel.jsx";
import "./site-studio-app.css";
import "./refresh/studio-refresh-theme.css";
import "./familiar-flow-system.css";
import "./refresh/everyday-flow-theme.css";
import "./reconstruction/private-preview.css";
import "./refresh/effortless-my-sites.css";

const LazyAffiliatePanel = lazy(() => import("./affiliate/AffiliatePanel.jsx"));
const AFFILIATE_ENABLED = import.meta.env.VITE_SITE_AFFILIATE_ENABLED === "true";
const AdvancedVisualEditor = lazy(() => import("./advanced-editor/AdvancedVisualEditor.jsx"));
// Easy Editing is eagerly included in the workspace bundle so opening this mode
// does not depend on a second, on-demand chunk request that can leave Suspense spinning.
const ProfessionalEditorWorkspace = lazy(() => import("./professional-editor/ProfessionalEditorWorkspace.jsx"));


// Shared customer-facing publishing terms. Prices and validity stay in PUBLISHING_PLANS.
function PublishingPlanBenefits() {
  return <section className="bmw-billing-message" aria-label="What every paid plan includes">
    <strong>What you get with every paid plan</strong>
    <ul>
      <li>Publish one website using your selected template, with hosting on BringMyWeb and a shareable public website link.</li>
      <li>Edit, save and republish the same website as often as you need during your active publishing period, without paying for each update.</li>
      <li>Responsive website layouts for mobile and desktop, with the editing tools available for your selected template.</li>
      <li>Access to your saved website and plan details.</li>
      {CUSTOMER_SUPPORT_ENABLED && <li>Access to customer support through your workspace.</li>}
    </ul>
    <strong>Why BringMyWeb?</strong>
    <span>Choose a ready-to-edit business website instead of setting up hosting, installing software or building a layout from scratch. Hosting is included for your selected validity, and you can update your own content without paying for every edit.</span>
    <details>
      <summary>Why not use traditional hosting or a free link-in-bio page?</summary>
      <p>Traditional hosting may suit businesses that need custom development, independent infrastructure or more control. A free link-in-bio page may be enough if you only need to share links. BringMyWeb is designed for customers who want a ready-made business website with the features of their selected template and a simple editing experience.</p>
    </details>
    <details>
      <summary>Do I need to buy hosting or a domain separately?</summary>
      <p>Separate hosting is not required during your active publishing period. Your plan includes a shareable BringMyWeb website link; a custom domain is not included.</p>
    </details>
    <strong>Before you pay</strong>
    <span>All paid plans include the same publishing benefits; only the price and validity differ. Payment is one-time, with no automatic renewal. Your paid period starts after payment verification. When it expires, public access pauses but your saved content remains available to edit. Renew to restore public access. A paid plan cannot be transferred to a different website or template. A custom domain is not included.</span>
  </section>;
}

const clone = (value) => JSON.parse(JSON.stringify(value));
const SITE_STUDIO_DEPLOYMENT_ENVIRONMENT = String(import.meta.env.VITE_SITE_STUDIO_DEPLOYMENT_ENVIRONMENT || (typeof __VERCEL_ENV__ === "string" ? __VERCEL_ENV__ : "development")).toLowerCase();
const IS_PRODUCTION_DEPLOYMENT = SITE_STUDIO_DEPLOYMENT_ENVIRONMENT === "production";
const ACCESS_PASS_UI = SITE_STUDIO_DEPLOYMENT_ENVIRONMENT === "preview" && SUPABASE_URL === "https://vctyqqzedytovfsayqae.supabase.co" && import.meta.env.VITE_ACCESS_PASS_UI === "true";
const COMMERCIAL_PRICING_PREVIEW = SITE_STUDIO_DEPLOYMENT_ENVIRONMENT === "preview" && SUPABASE_URL === "https://vctyqqzedytovfsayqae.supabase.co";
const COMMERCIAL_CHECKOUT_UI = SITE_STUDIO_DEPLOYMENT_ENVIRONMENT === "preview" && SUPABASE_URL === "https://vctyqqzedytovfsayqae.supabase.co" && import.meta.env.VITE_COMMERCIAL_TEST_CHECKOUT_UI !== "false" && import.meta.env.VITE_SITE_TEST_PAYMENT_LANE_ENABLED === "true";
// Only Testing001 Preview has the acceptance API installed. No production activation.
const LEGAL_ACCEPTANCE_PREVIEW = SITE_STUDIO_DEPLOYMENT_ENVIRONMENT === "preview" && SUPABASE_URL === "https://vctyqqzedytovfsayqae.supabase.co";
const PRIVATE_ASSET_DELIVERY_ENABLED = import.meta.env.VITE_SITE_STUDIO_PRIVATE_ASSET_DELIVERY === "true";
const R2_READ_ENDPOINT = releasedR2Endpoint({ enabled: import.meta.env.VITE_SITE_R2_READ_ENABLED === "true", environment: SITE_STUDIO_DEPLOYMENT_ENVIRONMENT, supabaseUrl: SUPABASE_URL, privateDelivery: PRIVATE_ASSET_DELIVERY_ENABLED, endpoint: import.meta.env.VITE_SITE_R2_ENDPOINT, productionReady: import.meta.env.VITE_SITE_R2_PRODUCTION_READY === "true", productionSchemaReady: import.meta.env.VITE_SITE_STUDIO_PRODUCTION_SCHEMA_READY === "true", publicEnforcement: import.meta.env.VITE_SITE_PUBLIC_ENTITLEMENT_ENFORCEMENT_ENABLED === "true" });
const R2_UPLOAD_REQUESTED = import.meta.env.VITE_SITE_R2_UPLOAD_ENABLED === "true";
const CUSTOMER_SUPPORT_ENABLED = import.meta.env.VITE_SITE_CUSTOMER_SUPPORT_ENABLED === "true";
const SITE_BILLING_HISTORY_ENABLED = import.meta.env.VITE_SITE_BILLING_HISTORY_ENABLED === "true";
const SITE_ACCOUNT_DELETION_ENABLED = import.meta.env.VITE_SITE_ACCOUNT_DELETION_ENABLED === "true";
const SITE_PRODUCTION_ENTITLEMENT_STATUS_READY = import.meta.env.VITE_SITE_PRODUCTION_ENTITLEMENT_STATUS_READY === "true";
const LEGACY_ASSET_BUCKET = "site-studio-assets";
const PRIVATE_ASSET_BUCKET = "site-studio-assets-private";
const ASSET_BUCKET = PRIVATE_ASSET_DELIVERY_ENABLED ? PRIVATE_ASSET_BUCKET : LEGACY_ASSET_BUCKET;
const PUBLIC_ENTITLEMENT_ENFORCEMENT_ENABLED = import.meta.env.VITE_SITE_PUBLIC_ENTITLEMENT_ENFORCEMENT_ENABLED === "true";
const PUBLISHING_ENTITLEMENTS_RELEASED = PRIVATE_ASSET_DELIVERY_ENABLED && PUBLIC_ENTITLEMENT_ENFORCEMENT_ENABLED;
const SITE_TRIAL_ACTIVATION_ENABLED = import.meta.env.VITE_SITE_TRIAL_ACTIVATION_ENABLED === "true" && PUBLISHING_ENTITLEMENTS_RELEASED;
// The public asset proxy and private bucket both enforce a 3 MiB ceiling.
// Keep uploads within that limit even while the legacy bucket is selected.
const MAX_ASSET_UPLOAD_BYTES = 3 * 1024 * 1024;

// A stalled draft lookup must never leave the workspace's busy state active forever.
// Supabase requests are read-only here; the timeout only bounds the UI wait.
function withWorkspaceRequestTimeout(request, label, timeoutMs = 15000) {
  let timeoutId;
  return Promise.race([
    Promise.resolve(request),
    new Promise((_, reject) => {
      timeoutId = window.setTimeout(() => {
        const error = new Error(label + " is taking too long. Check your connection and try opening the website again.");
        error.code = "SITE_STUDIO_REQUEST_TIMEOUT";
        reject(error);
      }, timeoutMs);
    })
  ]).finally(() => window.clearTimeout(timeoutId));
}
const EMPTY_PREVIEW_ASSET_URLS = Object.freeze({});
const resolveLegacyOwnerSiteAssetUrls = (document, projectId) => resolveOwnerSiteAssetUrls(supabase, document, projectId, { deploymentEnvironment: SITE_STUDIO_DEPLOYMENT_ENVIRONMENT, privateAssetDelivery: PRIVATE_ASSET_DELIVERY_ENABLED, bucketName: ASSET_BUCKET });
// Thumbnail cache retains only legacy URLs, never authenticated R2 Blob URLs.
const resolveSiteAssetUrls = (document, projectId) => resolveMixedAssets({ assetIds: collectSiteAssetIds(document), projectId, resolveLegacy: resolveLegacyOwnerSiteAssetUrls });
const resolveMixedPublicSiteAssets = (document, projectId) => resolveMixedAssets({
  assetIds: collectSiteAssetIds(document), projectId, endpoint: R2_READ_ENDPOINT,
  resolveLegacy: (legacyDocument, id) => resolvePublicSiteAssetUrls(supabase, legacyDocument, id, { deploymentEnvironment: SITE_STUDIO_DEPLOYMENT_ENVIRONMENT, privateAssetDelivery: PRIVATE_ASSET_DELIVERY_ENABLED, supabaseUrl: SUPABASE_URL })
});
const adapter = createSupabaseDraftAdapter(supabase);
const activeTemplatePackages = SITE_STUDIO_TEMPLATE_REGISTRY.list();
// Imported Website remains registered for existing drafts, but is not offered as a new starter.
const availableTemplatePackages = activeTemplatePackages.filter((item) => item.manifest.packageId !== "tpl_imported_website_v1");
const formatBillingDate = (value) => { if (!value) return "Date unavailable"; const date = new Date(value); if (Number.isNaN(date.getTime())) return "Date unavailable"; return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(date); };
const formatTestPaymentDate = (value) => { if (!value) return "Not recorded"; const date = new Date(value); if (Number.isNaN(date.getTime())) return "Date unavailable"; return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(date); };
const SITE_ENTITLEMENT_NOTIFICATIONS_ENABLED = import.meta.env.VITE_SITE_ENTITLEMENT_NOTIFICATIONS_ENABLED === "true";
// Test Mode is a separately gated sandbox lane. It must not depend on the live publishing entitlement rollout.
const SITE_TEST_PAYMENT_LANE_ENABLED = !IS_PRODUCTION_DEPLOYMENT && import.meta.env.VITE_SITE_TEST_PAYMENT_LANE_ENABLED === "true";
const SITE_TEST_PAYMENT_REPLACEMENT_ENABLED = SITE_TEST_PAYMENT_LANE_ENABLED && import.meta.env.VITE_SITE_TEST_PAYMENT_REPLACEMENT_ENABLED === "true";
const SITE_TEST_PAYMENT_UPGRADES_ENABLED = SITE_TEST_PAYMENT_LANE_ENABLED && import.meta.env.VITE_SITE_TEST_PAYMENT_UPGRADES_ENABLED === "true";
// Enable only with the coordinated Testing001 renewal SQL and Edge deployment.
const SITE_TEST_RENEWAL_READY = SITE_TEST_PAYMENT_LANE_ENABLED && import.meta.env.VITE_SITE_TEST_RENEWAL_READY === "true";
// Production checkout stays hidden unless deployment, private assets, public
// entitlement enforcement and the explicit client release flag all agree.
// Edge Functions independently enforce the legal/business release gates.
const SITE_PRODUCTION_PAYMENT_LANE_ENABLED = IS_PRODUCTION_DEPLOYMENT
  && PUBLISHING_ENTITLEMENTS_RELEASED
  && import.meta.env.VITE_SITE_PRODUCTION_PAYMENT_LANE_ENABLED === "true";
const BILLING_HISTORY_AVAILABLE = SITE_BILLING_HISTORY_ENABLED || SITE_PRODUCTION_PAYMENT_LANE_ENABLED;
const RAZORPAY_CHECKOUT_SCRIPT_URL = "https://checkout.razorpay.com/v1/checkout.js";
let razorpayCheckoutScriptPromise = null;
function loadRazorpayCheckout() {
  if (typeof window === "undefined") return Promise.reject(new Error("Razorpay Checkout is available only in a browser."));
  if (window.Razorpay) return Promise.resolve(window.Razorpay);
  if (!razorpayCheckoutScriptPromise) {
    razorpayCheckoutScriptPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = RAZORPAY_CHECKOUT_SCRIPT_URL;
      script.async = true;
      script.onload = () => window.Razorpay ? resolve(window.Razorpay) : reject(new Error("Razorpay Checkout did not initialize."));
      script.onerror = () => reject(new Error("Razorpay Checkout could not be loaded. Check your connection and try again."));
      document.head.appendChild(script);
    }).catch((reason) => { razorpayCheckoutScriptPromise = null; throw reason; });
  }
  return razorpayCheckoutScriptPromise;
}

const formatTrialRemaining = (value) => {
  const seconds = Number(value);
  if (!Number.isFinite(seconds) || seconds <= 0) return "less than a minute";
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.ceil((seconds % 3600) / 60);
  return hours > 0 ? hours + "h " + minutes + "m" : Math.max(1, minutes) + "m";
};

function SiteTrialReminderPanel({ onUpgrade }) {
  const [reminders, setReminders] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [dismissBusy, setDismissBusy] = useState(null);

  useEffect(() => {
    if (!SITE_ENTITLEMENT_NOTIFICATIONS_ENABLED) return undefined;
    let active = true;
    const refreshNotifications = async () => {
      try {
        const { data, error: requestError } = await supabase.rpc("get_my_site_entitlement_notifications", { p_limit: 30 });
        if (!active) return;
        if (requestError) throw requestError;
        setReminders(Array.isArray(data) ? data : []);
        setError("");
      } catch {
        if (active) setError("Website notifications are temporarily unavailable.");
      } finally {
        if (active) setLoading(false);
      }
    };
    setLoading(true);
    void refreshNotifications();
    const interval = window.setInterval(() => { void refreshNotifications(); }, 30000);
    return () => { active = false; window.clearInterval(interval); };
  }, []);

  const dismissReminder = async (reminderId) => {
    setDismissBusy(reminderId);
    setError("");
    try {
      const { data, error: requestError } = await supabase.rpc("mark_my_site_entitlement_notification_read", {
        p_notification_id: reminderId
      });
      if (requestError || data !== true) throw requestError || new Error("Reminder could not be dismissed.");
      setReminders((current) => current.filter((item) => item.notification_id !== reminderId));
    } catch {
      setError("This reminder could not be dismissed. Please try again.");
    } finally {
      setDismissBusy(null);
    }
  };

  if (!SITE_ENTITLEMENT_NOTIFICATIONS_ENABLED) return null;
  if (loading && !reminders.length) return <div className="studio-trial-reminders__loading" role="status">Checking publishing reminders…</div>;
  if (!reminders.length && !error) return null;

  return <section className="studio-trial-reminders" aria-label="Publishing trial reminders">
    {error && <p className="studio-trial-reminders__error" role="alert">{error}</p>}
    {reminders.map((reminder) => {
      const label = reminder.event_key === "trial_6h" || reminder.event_key === "paid_6h" ? "6-hour reminder"
        : reminder.event_key === "trial_3h" || reminder.event_key === "paid_3h" ? "3-hour reminder"
          : reminder.event_key === "trial_expired" || reminder.event_key === "paid_expired" ? "Expiry notice"
            : "Message from Bring My Web";
      return <article className="studio-trial-reminder" key={reminder.notification_id}>
        <div className="studio-trial-reminder__icon" aria-hidden="true"><Bell size={18}/></div>
        <div className="studio-trial-reminder__copy">
          <span className="studio-kicker">{label}</span>
          <strong>{reminder.title || "Website access update"}</strong>
          <p>{reminder.message} {reminder.entitlement_expires_at ? "Expiry: " + formatBillingDate(reminder.entitlement_expires_at) + "." : ""}</p>
        </div>
        <div className="studio-trial-reminder__actions">
          <button className="studio-primary" type="button" onClick={onUpgrade}>View plans</button>
          <button className="studio-secondary" type="button" onClick={() => void dismissReminder(reminder.notification_id)} disabled={dismissBusy === reminder.notification_id}>
            {dismissBusy === reminder.notification_id ? "Marking…" : "Mark as read"}
          </button>
        </div>
      </article>;
    })}
  </section>;
}

const formatSiteUpdatedAt = (value) => {
  if (!value) return "Date unavailable";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date unavailable";
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(date);
};

function SiteStudioPublicPage({ slug }) {
  const [record, setRecord] = useState(null);
  const [assetUrls, setAssetUrls] = useState({});
  const [error, setError] = useState("");
  const [expired, setExpired] = useState(false);
  useEffect(() => {
    let active = true;
    setRecord(null);
    setAssetUrls({});
    setError("");
    setExpired(false);
    const loadPublicSite = async () => {
      // The public-safe hint returns "expired" only when entitlement enforcement
      // is enabled. Otherwise the normal published-site lookup remains authoritative.
      const availability = await supabase.rpc("get_public_site_availability", { p_slug: slug }).catch(() => ({ data: null, error: true }));
      if (!active) return;
      if (!availability.error && availability.data === "expired") {
        setExpired(true);
        return;
      }
      const { data, error: requestError } = await supabase.rpc("get_published_site", { p_slug: slug });
      if (!active) return;
      if (requestError) setError("We couldn't load this website right now. Please try again later.");
      else if (!data?.length) setError("This website is currently unavailable. It may have been unpublished or its publishing access may have ended.");
      else setRecord(data[0]);
    };
    loadPublicSite().catch(() => {
      if (active) setError("We couldn't load this website right now. Please try again later.");
    });
    return () => { active = false; };
  }, [slug]);
  useEffect(() => {
    if (!record) { setAssetUrls({}); return undefined; }
    let active = true;
    resolveMixedPublicSiteAssets(record.document, record.project_id).then((urls) => { if (active) setAssetUrls(urls); })
      .catch(() => { if (active) setAssetUrls({}); });
    return () => { active = false; };
  }, [record]);
  if (expired) return <main className="studio-state studio-public-unavailable studio-public-expired" role="main">
    <div className="studio-public-unavailable__mark" aria-hidden="true">↗</div>
    <span className="studio-kicker">BRING MY WEB</span>
    <h1>Publishing period ended</h1>
    <p>This website's publishing access has expired. Its saved content remains private to the website owner.</p>
    <div className="studio-public-unavailable__actions">
      <a className="studio-primary" href="/studio">Are you the website owner? Open your workspace</a>
      <a className="studio-secondary" href="/">Back to Bring My Web</a>
    </div>
  </main>;
  if (error) return <main className="studio-state studio-public-unavailable" role="main">
    <div className="studio-public-unavailable__mark" aria-hidden="true">↗</div>
    <span className="studio-kicker">BRING MY WEB</span>
    <h1>Website unavailable</h1>
    <p>{error}</p>
    <div className="studio-public-unavailable__actions">
      <a className="studio-primary" href="/studio">Are you the website owner? Open your workspace</a>
      <a className="studio-secondary" href="/">Back to Bring My Web</a>
    </div>
  </main>;
  if (!record) return <StudioLoadingState title="Loading your website" description="Preparing the published website and its content…" variant="public" count={3}/>;
  const submitEnquiry = async (payload) => {
    const { error: submitError } = await supabase.rpc("submit_site_enquiry", {
      p_slug: slug,
      p_sender_name: payload.sender_name,
      p_sender_email: payload.sender_email || null,
      p_sender_phone: payload.sender_phone || null,
      p_message: payload.message
    });
    if (submitError) throw submitError;
  };
  const publishedPackageId = record.document?.metadata?.templatePackageId || "tpl_serene_studio_v1";
  const templatePackage = getSiteStudioTemplate(publishedPackageId);
  if (!templatePackage) return <main className="studio-state"><h1>Website template unavailable</h1><p>This published website uses a template release that is not installed in this Site Studio build.</p></main>;
  const PublicRenderer = templatePackage.Renderer;
  // Use the immutable, version-bound privacy snapshots from the published RPC.
  // Do not activate new structured intake on Production or unrelated templates.
  const structuredReady=LEGAL_ACCEPTANCE_PREVIEW&&publishedPackageId===SKILL_PACKAGE;
  const publicDocument=structuredReady?{...record.document,privacyConfig:record.privacy_configs&&typeof record.privacy_configs==="object"&&!Array.isArray(record.privacy_configs)?record.privacy_configs:{}}:record.document;
  const submitUnifiedForm=structuredReady?async payload=>{
    const {data,error}=await supabase.rpc("submit_site_form",{p_slug:slug,p_submission:payload});
    if(error||typeof data!=="string"||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(data))throw new Error("Your response could not be confirmed. Please retry the same response.");
  }:undefined;
  const reportControl=reportIntakeReady({enabled:import.meta.env.VITE_SITE_REPORT_INTAKE_ENABLED,environment:SITE_STUDIO_DEPLOYMENT_ENVIRONMENT,supabaseUrl:SUPABASE_URL,siteKey:import.meta.env.VITE_SITE_REPORT_TURNSTILE_SITE_KEY,allowedOrigin:import.meta.env.VITE_SITE_REPORT_ALLOWED_ORIGIN,origin:window.location.origin})?<PublicWebsiteReport key={slug} slug={slug} siteKey={import.meta.env.VITE_SITE_REPORT_TURNSTILE_SITE_KEY} client={supabase}/>:null;
  // Preserve the original public document for every existing non-structured route.
  if (!structuredReady) return <div className="studio-public-site"><PublicRenderer document={record.document} preview={false} onSubmitEnquiry={publishedPackageId===BIO_PACKAGE?undefined:submitEnquiry} assetUrls={assetUrls} />{reportControl}</div>;
  return <div className="studio-public-site"><PublicRenderer document={publicDocument} preview={false} onSubmitEnquiry={submitEnquiry} onSubmitUnifiedForm={submitUnifiedForm} assetUrls={assetUrls} />{reportControl}</div>;
}

class AdvancedEditorErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }
  static getDerivedStateFromError(error) {
    return { error };
  }
  componentDidCatch(error) {
    console.error("Advanced Editor failed to render:", error);
  }
  render() {
    if (this.state.error) {
      return <main className="studio-app">
        <section className="studio-empty" role="alert">
          <h2>Advanced Editing could not open</h2>
          <p>{this.state.error.message || "The editor encountered an unexpected error."}</p>
          <p>Your saved draft has not been changed. You can return to the editing-mode chooser and use Simple Editing.</p>
          <button className="studio-primary" type="button" onClick={this.props.onRecover}>Return to editing options</button>
        </section>
      </main>;
    }
    return this.props.children;
  }
}

function TemplateGalleryLivePreview({ templatePackage, document = templatePackage.defaultDocument }) {
  // Keep the starter fallback explicit: document={templatePackage.defaultDocument}; palette selections pass an override.
  const isHtmlImport = templatePackage.manifest.packageId === "tpl_imported_website_v1";
  if (isHtmlImport) return <div className="studio-template-gallery-live-preview" role="group" aria-label="Import your existing HTML website">
    <div className="studio-template-gallery-preview-placeholder" style={{ display: "grid", placeContent: "center", gap: 12, textAlign: "center", width: "100%", height: "100%", padding: 24, boxSizing: "border-box", whiteSpace: "normal" }}>
      <span aria-hidden="true" style={{ fontSize: 42 }}>{"</>"}</span>
      <strong style={{ fontSize: 22, color: "#4C1D95" }}>Bring your HTML website</strong>
      <span>Paste your HTML and CSS to convert it into an editable Site Studio website.</span>
      <span style={{ fontWeight: 700, color: "#6D28D9" }}>No blank starter · Source-driven import</span>
    </div>
  </div>;
  return <div className="studio-template-gallery-live-preview" role="group" aria-label={templatePackage.metadata.name + " section showcase"}>
    <TemplateShowcaseCarousel
      templatePackage={templatePackage}
      document={document}
      assetUrls={EMPTY_PREVIEW_ASSET_URLS}
      sampleCatalogue={supportsSampleContent(templatePackage.manifest.packageId)}
      ariaLabel={templatePackage.metadata.name + " template sections"}
      loadOnView
    />
  </div>;
}

function SiteCardLivePreview({ site, loadPreview, previewRevision }) {
  const viewportRef = React.useRef(null);
  const [shouldMount, setShouldMount] = useState(false);
  const [preview, setPreview] = useState(null);
  const [status, setStatus] = useState("loading");
  const [retry,setRetry]=useState(0);

  useEffect(() => {
    const node = viewportRef.current;
    if (!node) return undefined;
    if (typeof IntersectionObserver === "undefined") { setShouldMount(true); return undefined; }
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        setShouldMount(true);
        observer.disconnect();
      }
    }, { rootMargin: "220px" });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!shouldMount) return undefined;
    let active = true;
    setStatus("loading");
    setPreview(null);
    // Each mounted card owns its private object URLs. Cache only the legacy
    // preview; a card's R2 response must never enter the shared cache.
    const scope = createR2ImageScope();
    const lease = scope.begin();
    let subscription;
    let previewOwner;
    if (R2_READ_ENDPOINT) {
      subscription = supabase.auth.onAuthStateChange((event, session) => {
        if (event === "SIGNED_OUT" || (previewOwner && session?.user?.id !== previewOwner)) {
          active = false;
          scope.close();
          setPreview(null);
          setStatus("unavailable");
        }
      }).data.subscription;
    }
    loadPreview(site).then(async (result) => {
      if (!active || !lease.isCurrent()) return;
      previewOwner = result.ownerId;
      setPreview(result);
      setStatus("ready");
      if (!R2_READ_ENDPOINT) return;
      try {
        const urls = await loadR2Thumbnail({
          endpoint: R2_READ_ENDPOINT, owner: result.ownerId, projectId: site.id,
          assetIds: collectSiteAssetIds(result.document), lease,
          getSession: async () => {
            const { data, error } = await supabase.auth.getSession();
            if (error) throw error;
            return data.session;
          }
        });
        if (active && lease.isCurrent()) setPreview({ ...result, assetUrls: { ...result.assetUrls, ...urls } });
      } catch { /* Keep the safe legacy preview; never fall back for R2 assets. */ }
    }).catch(() => {
      if (active) setStatus("unavailable");
    });
    return () => { active = false; scope.close(); subscription?.unsubscribe(); };
  }, [shouldMount, site.id, site.updated_at, loadPreview, previewRevision,retry]);

  return <div ref={viewportRef} className="studio-site-thumbnail-preview" role="group" aria-label={"Saved website section showcase for " + site.name}>
    {(!shouldMount || status === "loading") && <div className="studio-site-thumbnail-skeleton" aria-hidden="true"><i/><i/><i/></div>}
    {shouldMount && status === "unavailable" && <div className="studio-site-thumbnail-placeholder effortless-preview-fallback" role="status"><Globe2 size={28} aria-hidden="true"/><strong>Website preview unavailable</strong><span>You can still try opening the editor or preview.</span><button type="button" className="effortless-preview-retry" onClick={()=>setRetry(n=>n+1)}>Retry preview</button></div>}
    {shouldMount && status === "ready" && preview && <TemplateShowcaseCarousel
      templatePackage={preview.templatePackage}
      document={preview.document}
      assetUrls={preview.assetUrls}
      ariaLabel={site.name + " saved website sections"}
      loadOnView={false}
    />}
  </div>;
}


function SiteCustomerSupportPage({ user, sites, onNavigate, onSignOut, initialProjectId = "", initialKind = "review", supportPackageId = null, actions }) {
  const [submissionKind, setSubmissionKind] = useState(initialKind==="refund"&&refundUpdatesPreview?"refund":initialKind==="message"||initialProjectId?"message":"review");
  const [rating, setRating] = useState(5);
  const [category, setCategory] = useState(initialProjectId?"technical_issue":"general_feedback");
  const [projectId, setProjectId] = useState(initialProjectId || "");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [tickets, setTickets] = useState([]);
  const [threadTicket,setThreadTicket]=useState(null);
  const [historyError,setHistoryError]=useState("");
  const submissionLock=React.useRef(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    supabase.rpc("list_my_support_tickets", { p_limit: 20 }).then(({ data, error: requestError }) => {
      if (!active) return;
      if (requestError || !Array.isArray(data)) {
        setHistoryError("Your support history is temporarily unavailable.");
        return;
      }
      setTickets(Array.isArray(data) ? data : []);
    }).catch(() => {
      if (active) setHistoryError("Your support history is temporarily unavailable.");
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, []);

  const submitTicket = async (event) => {
    event.preventDefault();
    if (busy || submissionLock.current || submissionKind === "refund") return;
    const isReview = submissionKind === "review";
    const minimumLength = isReview ? 8 : 5;
    const maximumLength = isReview ? 4000 - `Rating: ${rating}/5 stars\n\n`.length : 4000;
    if(message.trim().length>maximumLength){setError("Please shorten your message to "+maximumLength+" characters.");return;}
    if (message.trim().length < minimumLength) {
      setError(isReview
        ? "Please write at least 8 characters so your review can be submitted."
        : "Please write at least 5 characters in your message.");
      document.getElementById("studio-support-message")?.focus();
      return;
    }
    if (!isReview && subject.trim().length < 3) {
      setError("Please add a subject of at least 3 characters.");
      document.getElementById("studio-support-subject")?.focus();
      return;
    }
    submissionLock.current=true;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const ticketSubject = isReview ? `Bring My Web review — ${rating}/5 stars` : subject.trim();
      const ticketMessage = isReview ? `Rating: ${rating}/5 stars

${message.trim()}` : message.trim();
      const payload = {
        p_project_id: isReview ? null : (projectId || null),
        p_category: isReview ? "general_feedback" : category,
        p_subject: ticketSubject,
        p_message: ticketMessage
      };
      const request=LEGAL_ACCEPTANCE_PREVIEW?await supportRequestKey(user.id,payload,globalThis.crypto,window.sessionStorage):null;
      const {data,error:requestError}=request?await supabase.rpc("create_my_support_ticket_idempotent",{...payload,p_request_key:request.key}):await supabase.rpc("create_my_support_ticket",payload);
      if (requestError) {
        const backendMessage = String(requestError.message || "");
        if (requestError.code === "P0001" || backendMessage.includes("support_ticket_rate_limited")) {
          throw new Error("You've reached the short-term support request limit. Please try again later.");
        }
        if (requestError.code === "28000" || backendMessage.includes("site_authentication_required")) {
          throw new Error("Your sign-in session has expired. Sign in again, then submit your review.");
        }
        if (backendMessage.includes("site_account_inactive")) {
          throw new Error("Your account is not currently active for submissions. Please contact the Bring My Web team.");
        }
        if (backendMessage.includes("site_customer_support_disabled") || backendMessage.includes("support_feature_disabled")) {
          throw new Error("Support submissions are temporarily paused. Please try again later.");
        }
        if (requestError.code === "42501") {
          throw new Error("Your account does not currently have permission to submit this request. Please contact the Bring My Web team.");
        }
        if (requestError.code === "PGRST202" || requestError.code === "42883") {
          throw new Error("The review service is still updating. Refresh the page and try again in a minute.");
        }
        throw new Error("Submission could not be confirmed. Check support history before sending again.");
      }
      if(typeof data!=="string"||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(data))throw new Error("Submission could not be confirmed. Check support history before sending again.");
      if(request){try{clearSupportRequestKey(window.sessionStorage,request);}catch{/* Confirmed ticket remains successful. */}}
      setSubject("");
      setMessage("");
      setCategory("general_feedback");
      setProjectId("");
      setRating(5);
      setNotice((isReview ? "Thank you — your review was sent directly to the Bring My Web team. Reference: " : "Your message has been sent. Reference: ") + String(data || "").slice(0, 8).toUpperCase());
      try {
        const refreshed = await supabase.rpc("list_my_support_tickets", { p_limit: 20 });
        if(refreshed.error||!Array.isArray(refreshed.data))throw Error("history_unavailable");
        setTickets(refreshed.data);setHistoryError("");
      }catch{setHistoryError("Your message was sent, but support history could not be refreshed. Reopen Help & Feedback to check.");}
    } catch (reason) {
      setError(reason?.message || "Submission could not be confirmed. Check support history before sending again.");
    } finally {
      submissionLock.current=false;
      setBusy(false);
    }
  };

  return <StudioRefreshShell className="studio-support-page" activeScreen="help" breadcrumb="Help & Feedback" onNavigate={onNavigate} onSignOut={onSignOut} actions={actions}>
    <section className="studio-dashboard bmw-support-layout">
      <span className="studio-kicker">WE'RE HERE TO HELP</span>
      <h1>Help &amp; Feedback</h1>
      <p className="studio-support-intro">Tell us what you need help with or share an idea to improve Bring My Web.</p>
      <CustomerHelpGuide key={user.id} onNavigate={onNavigate} client={supabase} packageId={supportPackageId} initialProjectId={initialProjectId} initialKind={initialKind} busy={busy} onContact={()=>{if(!busy&&submissionKind!=="refund"&&!message.trim())setSubmissionKind("message");document.getElementById("studio-support-kind")?.focus();}} onHistory={()=>document.getElementById("studio-support-history-title")?.focus()}/>
      <>
        <div className="bmw-support-grid">
          <form className="bmw-support-card" onSubmit={submitTicket}>
            <h2>{submissionKind === "refund" ? "Request a refund" : submissionKind==="message"?"Contact support":"Share your experience"}</h2>
            <p>{submissionKind === "refund" ? "Choose a verified payment below. You do not need to send an email." : submissionKind==="message"?"Your support request goes privately to the Bring My Web team.":"Your review goes privately to the Bring My Web team. It is not published publicly."}</p>
            <label htmlFor="studio-support-kind">What would you like to send?
              <select id="studio-support-kind" value={submissionKind} onChange={(event) => setSubmissionKind(event.target.value)} disabled={busy}>
                <option value="review">Rate Bring My Web</option>
                <option value="message">Ask a question or send feedback</option>
                {refundUpdatesPreview&&<option value="refund">Request a refund</option>}
              </select>
            </label>
            {submissionKind !== "refund" && <>{submissionKind === "review" ? <fieldset className="studio-platform-rating">
              <legend>Your rating</legend>
              <div role="radiogroup" aria-label="Rate Bring My Web from 1 to 5 stars" onKeyDown={(event) => {
                let nextRating = rating;
                if (event.key === "ArrowRight" || event.key === "ArrowUp") nextRating = Math.min(5, rating + 1);
                else if (event.key === "ArrowLeft" || event.key === "ArrowDown") nextRating = Math.max(1, rating - 1);
                else if (event.key === "Home") nextRating = 1;
                else if (event.key === "End") nextRating = 5;
                else return;
                event.preventDefault();
                setRating(nextRating);
                event.currentTarget.querySelectorAll('[role="radio"]')[nextRating - 1]?.focus();
              }}>
                {[1, 2, 3, 4, 5].map((value) => <button key={value} type="button" role="radio" aria-checked={rating === value} tabIndex={rating === value ? 0 : -1} aria-label={value + " out of 5 stars"} className={value <= rating ? "is-selected" : ""} onClick={() => setRating(value)} disabled={busy}>★</button>)}
              </div>
              <small>{rating} out of 5 stars</small>
            </fieldset> : <>
              <label htmlFor="studio-support-category">What is this about?
                <select id="studio-support-category" value={category} onChange={(event) => setCategory(event.target.value)} disabled={busy}>
                  <option value="technical_issue">A technical issue</option>
                  <option value="billing_question">Billing question</option>
                  <option value="feature_request">Feature request</option>
                  <option value="general_feedback">General feedback</option>
                  <option value="other">Something else</option>
                </select>
              </label>
              <label htmlFor="studio-support-site">Website (optional)
                <select id="studio-support-site" value={projectId} onChange={(event) => setProjectId(event.target.value)} disabled={busy}>
                  <option value="">General question — no website selected</option>
                  {sites.map((site) => <option key={site.id} value={site.id}>{site.name}</option>)}
                </select>
              </label>
              <label htmlFor="studio-support-subject">Subject
                <input id="studio-support-subject" value={subject} onChange={(event) => { setSubject(event.target.value); if (error) setError(""); }} maxLength={120} disabled={busy} placeholder="A short summary"/>
              </label>
            </>}
            <label htmlFor="studio-support-message">{submissionKind === "review" ? "Your review" : "Message"}
              <textarea id="studio-support-message" value={message} onChange={(event) => { setMessage(event.target.value); if (error) setError(""); }} maxLength={submissionKind==="review"?4000-`Rating: ${rating}/5 stars\n\n`.length:4000} rows={6} disabled={busy} aria-describedby="studio-support-message-hint" placeholder={submissionKind === "review" ? "Tell us what you like or what we could improve…" : "Tell us what happened or what you'd like to share."}/>
              <small id="studio-support-message-hint" className="studio-support-message-hint">{message.trim().length} / {(submissionKind==="review"?4000-`Rating: ${rating}/5 stars\n\n`.length:4000).toLocaleString("en-IN")} characters · {submissionKind === "review" ? "At least 8 characters" : "At least 5 characters"}</small>
            </label>
            {error ? <p className="studio-alert" role="alert">{error}</p> : null}
            {notice ? <p className="studio-success" role="status">{notice}</p> : null}
            <button className="studio-primary studio-support-submit" type="submit" disabled={busy} aria-live="polite">{busy ? "Sending…" : submissionKind === "review" ? "Submit private review" : "Send message"}</button>
            <small>Signed in as {user.email}. Please don't include passwords, verification codes or payment card details.</small></>}
          </form>
          {submissionKind === "refund" && <section className="bmw-support-card"><FinanceHistory client={supabase} sites={sites} refundOnly/></section>}
          <section className="bmw-support-card" aria-labelledby="studio-support-history-title">
            <h2 id="studio-support-history-title" tabIndex={-1}>Your support history</h2>
            {historyError&&<p role="alert">{historyError}</p>}
            {loading ? <p role="status">Loading your messages…</p> : tickets.length ? <ul>
              {tickets.map((ticket) => <li key={ticket.ticket_id}>
                <div><strong>{ticket.subject}</strong><small>{ticket.project_name || "General question"} · {ticket.category.replaceAll("_", " ")}</small></div>
                <span className={"studio-support-status is-" + ticket.status}>{ticket.status.replaceAll("_", " ")}</span>
                {SUPPORT_THREADS_ENABLED&&<button type="button" className="studio-secondary" aria-expanded={threadTicket===ticket.ticket_id} onClick={()=>setThreadTicket(v=>v===ticket.ticket_id?null:ticket.ticket_id)}>Conversation</button>}
              </li>)}
            </ul> : historyError?null:<p>No support messages yet. Your submitted requests will appear here.</p>}
            {SUPPORT_THREADS_ENABLED&&threadTicket&&tickets.some(t=>t.ticket_id===threadTicket)&&<SupportThread key={user.id+":"+threadTicket} client={supabase} accountId={user.id} ticketId={threadTicket} onConfirmed={r=>setTickets(current=>current.map(t=>t.ticket_id===r.ticket_id?{...t,status:r.status}:t))}/>}
          </section>
        </div>
      </>
    </section>
  </StudioRefreshShell>;
}

function SiteStudioWorkspace({ user, onSignOut }) {
  const [sites, setSites] = useState([]);
  const [websiteAction, setWebsiteAction] = useState(null);
  const websiteActionLock = React.useRef(false);
  const [paymentConsent, setPaymentConsent] = useState(null);
  const paymentConsentResolver = React.useRef(null);
  const paymentConsentSequence = React.useRef(0);
  const resolvePaymentConsent = useCallback((approved) => {
    const resolve = paymentConsentResolver.current;
    paymentConsentResolver.current = null;
    setPaymentConsent(null);
    resolve?.(approved === true);
  }, []);
  const requestPaymentConsent = useCallback((title, message) => {
    if (paymentConsentResolver.current || screenRef.current !== "publish-plans") return Promise.resolve(false);
    return new Promise(resolve => {
      paymentConsentResolver.current = resolve;
      setPaymentConsent({ id: ++paymentConsentSequence.current, title, message });
    });
  }, []);
  useEffect(() => () => {
    const resolve = paymentConsentResolver.current;
    paymentConsentResolver.current = null;
    resolve?.(false);
  }, []);
  const [billingAccounts, setBillingAccounts] = useState([]);
  const [billingLoading, setBillingLoading] = useState(false);
  const [billingError, setBillingError] = useState("");
  const [paymentHistory, setPaymentHistory] = useState([]);
  const [paymentHistoryLoading, setPaymentHistoryLoading] = useState(false);
  const refundRequestLock = React.useRef(false);
  const [refundReviewTarget, setRefundReviewTarget] = useState(null);
  const [discardTarget, setDiscardTarget] = useState(null);
  const [paymentHistoryError, setPaymentHistoryError] = useState("");
  const [entitlementResult, setTrialEntitlement] = useState(null);
  const [checkoutBusy, setCheckoutBusy] = useState(false);
  const [commercialSelection,setCommercialSelection]=useState(null);
  const [financeRecoveryRequested,setFinanceRecoveryRequested]=useState(false);
  const [commercialCheckoutSnapshot,setCommercialCheckoutSnapshot]=useState(null);
  const checkoutRecoveryRef = React.useRef(null);
  const checkoutPageRef = React.useRef(null);
  const revealCheckoutRecovery = React.useRef(false);
  const [productionPublicationPending, setProductionPublicationPending] = useState(null);
  const [productionBillingChecked, setProductionBillingChecked] = useState(false);
  const [trialActivationBusy, setTrialActivationBusy] = useState(false);
  const [storedTestPaymentTransactions, setTestPaymentTransactions] = useState([]);
  const [testHistoryScope, setTestHistoryScope] = useState(null);
  const testHistoryGeneration = React.useRef(0);
  const [testPaymentLoading, setTestPaymentLoading] = useState(true);
  const [testPaymentError, setTestPaymentError] = useState("");
  const [storedBlockedPlanOrder, setBlockedPlanOrder] = useState(null);
  const [reconcilingTransactionId, setReconcilingTransactionId] = useState("");
  const [upgradeBusy, setUpgradeBusy] = useState(false);
  const [upgradePendingOrder, setUpgradePendingOrder] = useState(null);
  const [siteDraftIndex, setSiteDraftIndex] = useState({});
  const thumbnailPreviewCacheRef = React.useRef(new Map());
  const siteListRead=useMemo(()=>createLatestSiteRead(),[user.id]);
  const [enquiryCounts, setEnquiryCounts] = useState({});
  const [previewRevision, setPreviewRevision] = useState(0);
  const [siteSearch, setSiteSearch] = useState("");
  const [siteFilter, setSiteFilter] = useState("all");
  const [siteSort, setSiteSort] = useState("recent");
  const [siteView, setSiteView] = useState("grid");
  const [templateSearch, setTemplateSearch] = useState("");
  const [templateCategory, setTemplateCategory] = useState("all");
  const [templateTier, setTemplateTier] = useState("all");
  const [previewViewport, setPreviewViewport] = useState("desktop");
  const [previewThemePreset, setPreviewThemePreset] = useState(() => new URLSearchParams(window.location.search).get("palette") || "rose");
  const [templateStartSource,setTemplateStartSource]=useState(()=>new URLSearchParams(window.location.search).get("from")==="preview"?"template-preview":"templates");
  const templateStartLock=React.useRef(false);
  const replaceTemplateStartHistory=React.useRef(false);
  const [showTemplateSamples, setShowTemplateSamples] = useState(true);
  const [templatePaletteSelections, setTemplatePaletteSelections] = useState({});
  const [screen, setScreenState] = useState(() => { const params = new URLSearchParams(window.location.search); const requested = params.get("page"); if (["publish-plans","test-payments"].includes(requested) && !params.get("project")) return "sites"; if (requested === "inbox" && !params.get("project")) return "sites"; const allowed = ["sites", "templates", "template-preview", ...(COMMERCIAL_PRICING_PREVIEW ? ["template-start"] : []), "site-preview", "privacy-settings", "publish-plans", "test-payments", "editor-mode", "editor", "easy-editor", "advanced-editor", "professional-editor", "inbox", "profile", "billing", "test-payments", "help"]; return requested === "affiliate" ? (AFFILIATE_ENABLED ? "affiliate" : "sites") : IS_PRODUCTION_DEPLOYMENT && requested === "test-payments" ? "sites" : allowed.includes(requested) ? requested : "sites"; });
  const [activeDraft, setActiveDraft] = useState(null);
  useEffect(()=>{if(screen!=="billing")setFinanceRecoveryRequested(false);},[screen]);
  useEffect(()=>{if(screen!=="publish-plans")setCommercialSelection(null);
    if(screen!=="publish-plans")setCommercialCheckoutSnapshot(null);},[screen]);
  const [legalPublicationCheck,setLegalPublicationCheck]=useState(null);
  const [legalReview, setLegalReview] = useState(null);
  const legalReviewResolver = React.useRef(null);
  const legalReviewScopeRef = React.useRef(null);
  const legalReviewMounted = React.useRef(false);
  const currentLegalScope = screen === "publish-plans" ? legalDraftScope(user.id, activeDraft) : null;
  legalReviewScopeRef.current = currentLegalScope;
  const resolveLegalReview = useCallback((accepted) => {
    const pending = legalReviewResolver.current;
    legalReviewResolver.current = null;
    setLegalReview(null);
    pending?.resolve(accepted === true && pending.scope === legalReviewScopeRef.current);
  }, []);
  useEffect(() => {
    legalReviewMounted.current = true;
    return () => {
      legalReviewMounted.current = false;
      const pending = legalReviewResolver.current;
      legalReviewResolver.current = null;
      pending?.resolve(false);
    };
  }, []);
  useEffect(() => {
    if (legalReviewResolver.current && legalReviewResolver.current.scope !== currentLegalScope) resolveLegalReview(false);
  }, [currentLegalScope, resolveLegalReview]);
  const reviewPublishingPolicies = async (draft) => {
    if (!LEGAL_ACCEPTANCE_PREVIEW) return true;
    const scope = legalDraftScope(user.id, draft);
    const isCurrent = () => legalReviewMounted.current && scope !== null && legalReviewScopeRef.current === scope;
    return ensureLegalAcceptance({
      client: supabase, draft, isCurrent,
      requestReview: state => {
        if (!isCurrent() || legalReviewResolver.current || paymentConsentResolver.current) return Promise.resolve(false);
        return new Promise(resolve => {
          legalReviewResolver.current = { scope, resolve };
          setLegalReview({ scope, state });
        });
      }
    });
  };
  const activeHistoryScope = activeDraft?.projectId ? user.id + ":" + activeDraft.projectId : null;
  const latestHistoryScope = React.useRef(activeHistoryScope);
  latestHistoryScope.current = activeHistoryScope;
  const testHistoryReady = activeHistoryScope !== null && testHistoryScope === activeHistoryScope;
  const blockedPlanOrder = testHistoryReady ? storedBlockedPlanOrder : null;
  const testPaymentTransactions = testHistoryReady ? storedTestPaymentTransactions : [];
  const [entitlementRefresh, setEntitlementRefresh] = useState(0);
  const trialPublishLock = React.useRef(false);
  const trialEntitlement = entitlementResult?.projectId === activeDraft?.projectId && entitlementResult?.ownerId === user.id
    ? entitlementResult : { status: "checking", type: null, expiresAt: null, error: false };
  const currentTrialAction = trialAction(trialEntitlement, SITE_TRIAL_ACTIVATION_ENABLED);
  const currentPaidAccess = activePaid(trialEntitlement);
  const currentComplimentaryAction = complimentaryAction(trialEntitlement, ACCESS_PASS_UI);
  const statusChecked = !trialEntitlement.error && !["checking", "not_released"].includes(trialEntitlement.status);
  const renewalChecksReady = !SITE_TEST_RENEWAL_READY || (statusChecked && testHistoryReady && !testPaymentLoading && !testPaymentError);
  React.useEffect(() => {
    if (screen !== "publish-plans") { revealCheckoutRecovery.current = false; return; }
    if (!revealCheckoutRecovery.current || checkoutBusy || (!IS_PRODUCTION_DEPLOYMENT && (testPaymentLoading || !testHistoryReady && !testPaymentError))) return;
    const panel = checkoutRecoveryRef.current;
    const target = panel?.childElementCount ? panel : checkoutPageRef.current;
    if (!target) return;
    revealCheckoutRecovery.current = false;
    target.focus({preventScroll:true});
    target.scrollIntoView({block:"start",behavior:"auto"});
  }, [screen, checkoutBusy, testPaymentLoading, testHistoryReady, testPaymentError, blockedPlanOrder, productionPublicationPending]);
  const [selectedTemplateId, setSelectedTemplateId] = useState(() => { const requested = new URLSearchParams(window.location.search).get("template"); return activeTemplatePackages.some((item) => item.manifest.packageId === requested) ? requested : activeTemplatePackages[0]?.manifest.packageId || ""; });
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [routeRestoring, setRouteRestoring] = useState(() => ["site-preview", "privacy-settings", "publish-plans", "test-payments", "editor-mode", "easy-editor", "advanced-editor", "professional-editor", "inbox"].includes(new URLSearchParams(window.location.search).get("page")) && Boolean(new URLSearchParams(window.location.search).get("project")));
  const [notice, setNotice] = useState("");
  const [publishedUrl, setPublishedUrl] = useState("");
  const [error, setError] = useState("");
  const [inboxSite, setInboxSite] = useState(null);
  const [inboxPackageId, setInboxPackageId] = useState("");
  const [enquiries, setEnquiries] = useState([]);
  const [structuredSubmissions, setStructuredSubmissions] = useState([]);
  const [submissionStatusFilter, setSubmissionStatusFilter] = useState("all");
  const [enquirySearch, setEnquirySearch] = useState("");
  const [enquiryTypeFilter, setEnquiryTypeFilter] = useState("all");
  const [enquiryContactFilter, setEnquiryContactFilter] = useState("all");
  const [enquirySort, setEnquirySort] = useState("newest");
  const [inboxLoading, setInboxLoading] = useState(false);
  const [assetUrls, setAssetUrls] = useState({});
  const r2ImageScope = useMemo(() => createR2ImageScope(), [user.id]);
  const activeImageLeaseRef = React.useRef(null);
  const workspaceLoadScope = useMemo(() => createWorkspaceLoadScope(r2ImageScope), [r2ImageScope]);
  const inboxRequestRef = React.useRef(0);
  const setScreen = useCallback((next) => {
    if (next === "affiliate" && !AFFILIATE_ENABLED) return;
    if (next !== "inbox") { ++inboxRequestRef.current; setInboxLoading(false); }
    if (workspaceLoadScope.isPending() || ["sites", "templates", "template-preview", "template-start", "profile", "billing", "help", "inbox", "affiliate"].includes(next)) {
      if (workspaceLoadScope.close()) { setBusy(false); setRouteRestoring(false); }
      activeImageLeaseRef.current = null;
      setAssetUrls({});
    }
    setScreenState(next);
  }, [workspaceLoadScope]);
  const beginWebsiteLoad = () => {
    const request = workspaceLoadScope.begin();
    activeImageLeaseRef.current = null;
    setAssetUrls({});
    return request;
  };
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT" || (session?.user?.id && session.user.id !== user.id)) {
        if (workspaceLoadScope.close()) { setBusy(false); setRouteRestoring(false); }
        activeImageLeaseRef.current = null;
        siteListRead.close();
        ++inboxRequestRef.current;
        thumbnailPreviewCacheRef.current.clear();
        setAssetUrls({});
      }
    });
    return () => {
      data?.subscription?.unsubscribe();
      workspaceLoadScope.close();
      siteListRead.close();
      ++inboxRequestRef.current;
      thumbnailPreviewCacheRef.current.clear();
    };
  }, [workspaceLoadScope, user.id,siteListRead]);
  const loadActiveSiteAssetUrls = async (document, projectId, request) => {
    if (!request.isCurrent()) throw new Error("Website selection has changed.");
    const lease = request.lease;
    const urls = await resolveMixedAssets({
      assetIds: collectSiteAssetIds(document), projectId, endpoint: R2_READ_ENDPOINT,
      resolveLegacy: resolveLegacyOwnerSiteAssetUrls, owner: user.id, lease,
      getSession: async () => {
        const { data, error } = await supabase.auth.getSession();
        if (error) throw error;
        return data.session;
      }
    });
    if (!request.isCurrent() || !lease.isCurrent()) throw new Error("Image preview has changed.");
    return urls;
  };
  const loadBioRecovery = (loaded,projectId) => CREATIVE_PACKAGES.includes(loaded.packageId)?readBioRecovery(bioTabStorage(),bioRecoveryScope(user.id,projectId,loaded.draftId),loaded.revision,loaded.document,d=>validateSiteDocument(d,getSiteStudioTemplate(loaded.packageId).manifest).length===0):{status:"none"};
  const commitLoadedWebsite = (request, loaded, projectId, urls, siteStatus) => {
    if (!request.isCurrent() || !request.lease.isCurrent()) return false;
    activeImageLeaseRef.current = { projectId, draftId: loaded.draftId, owner: user.id, lease: request.lease };
    setSelectedTemplateId(loaded.packageId);
    setActiveDraft({ ...loaded, projectId, ...(siteStatus === undefined ? {} : { siteStatus }) });
    setAssetUrls(urls);
    setEditorDirty(false);
    return true;
  };
  const [editorDirty, setEditorDirty] = useState(false);
  const screenRef = React.useRef(screen);
  const editorDirtyRef = React.useRef(editorDirty);
  screenRef.current = screen;
  useEffect(() => {
    if (screen !== "publish-plans" && paymentConsentResolver.current) resolvePaymentConsent(false);
    if (screen !== "billing") setRefundReviewTarget(null);
    setDiscardTarget(null);
    if (!websiteActionLock.current) setWebsiteAction(null);
  }, [screen, resolvePaymentConsent]);
  editorDirtyRef.current = editorDirty;
  const [profilePassword, setProfilePassword] = useState("");
  const [profilePasswordConfirm, setProfilePasswordConfirm] = useState("");
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileNotice, setProfileNotice] = useState("");
  const [profileError, setProfileError] = useState("");
  const [deletionEmail, setDeletionEmail] = useState("");
  const [deletionConfirmation, setDeletionConfirmation] = useState("");
  const [deletionBusy, setDeletionBusy] = useState(false);
  const [deletionMessage, setDeletionMessage] = useState("");
  const [deletionPaymentBlocked, setDeletionPaymentBlocked] = useState(false);
  const deletionLock = React.useRef(false);
  const [supportProjectId, setSupportProjectId] = useState("");
  const [supportInitialKind,setSupportInitialKind]=useState("review");
  const [workspaceUpdatesOpen, setWorkspaceUpdatesOpen] = useState(false);
  const [workspaceProfileOpen, setWorkspaceProfileOpen] = useState(false);
  const refundUpdates=useCustomerRefundUpdates(supabase,user.id,workspaceUpdatesOpen);
  const [billingRefundRequest,setBillingRefundRequest]=useState(0);
  useEffect(()=>{if(screen!=="billing")setBillingRefundRequest(0);},[screen]);
  const openRefundHistory=()=>{setWorkspaceUpdatesOpen(false);setWorkspaceProfileOpen(false);setFinanceRecoveryRequested(false);if(COMMERCIAL_PRICING_PREVIEW)setBillingRefundRequest(n=>n+1);setScreen("billing");};
  const accountRefundProps={refundUpdates,onOpenRefunds:openRefundHistory};

  const cardStatus=useMySitesCardStatus({client:supabase,ownerId:user.id,sites,revision:previewRevision,enabled:screen==="sites"&&!loading,readAccess:COMMERCIAL_PRICING_PREVIEW||(!IS_PRODUCTION_DEPLOYMENT||SITE_PRODUCTION_ENTITLEMENT_STATUS_READY)&&(ACCESS_PASS_UI||SITE_TRIAL_ACTIVATION_ENABLED||SITE_PRODUCTION_PAYMENT_LANE_ENABLED||SITE_TEST_PAYMENT_LANE_ENABLED),readPayments:COMMERCIAL_PRICING_PREVIEW,validateHistory:validateFinanceHistory});
  const publishedSiteCount = sites.filter(site=>publicationPresentation(site).live).length;
  const legalPublicationStatus=legalPublicationCheck?.projectId===activeDraft?.projectId?legalPublicationCheck?.status:null;
  useEffect(()=>{
    if(!LEGAL_ACCEPTANCE_PREVIEW||screen!=="publish-plans"||!activeDraft?.projectId)return;
    const projectId=activeDraft.projectId,controller=new AbortController();
    let current=true;
    setLegalPublicationCheck({projectId,status:"unknown"});
    void readPublicationStatus(supabase,projectId,controller.signal).then(status=>{if(current)setLegalPublicationCheck({projectId,status});});
    return ()=>{current=false;controller.abort();};
  },[screen,activeDraft?.projectId,entitlementRefresh]);
  const draftSiteCount = sites.length - publishedSiteCount;
  const totalEnquiryCount = loading||error ? null : sites.length === 0 ? (error?null:0) : sites.every((site) => Number.isSafeInteger(enquiryCounts[site.id])&&enquiryCounts[site.id]>=0) ? sites.reduce((sum, site) => sum + enquiryCounts[site.id], 0) : null;
  const filteredSites = useMemo(() => {
    const query = siteSearch.trim().toLowerCase();
    return sites.filter((site) => {
      const matchesQuery = !query || [site.name, site.slug].some((value) => String(value || "").toLowerCase().includes(query));
      const isPublic=publicationPresentation(site).live;
      const matchesStatus = siteFilter === "all" || (siteFilter === "published" && isPublic) || (siteFilter === "draft" && !isPublic);
      return matchesQuery && matchesStatus;
    });
  }, [sites, siteSearch, siteFilter]);
  const sortedSites = useMemo(() => [...filteredSites].sort((a, b) => {
    if (siteSort === "name") return String(a.name || "").localeCompare(String(b.name || ""));
    const aTime = new Date(a.updated_at || 0).getTime();
    const bTime = new Date(b.updated_at || 0).getTime();
    return siteSort === "oldest" ? aTime - bTime : bTime - aTime;
  }), [filteredSites, siteSort]);

  const loadSites = useCallback(async () => {
    const request=siteListRead.begin();
    const controller=request.controller;
    const assertCurrent=()=>{if(!request.isCurrent()||controller.signal.aborted)throw new Error("Website list request expired.");};
    setLoading(true); setError("");
    const requestTimeout = window.setTimeout(() => controller.abort(), 12000);
    try {
      // Load projects independently from drafts. This avoids depending on a
      // nested PostgREST relationship when the owner opens an existing site.
      const { data, error: queryError } = await supabase
        .from("site_projects")
        .select("id,name,slug,status,updated_at")
        .eq("owner_user_id", user.id)
        .order("updated_at", { ascending: false })
        .abortSignal(controller.signal);
      if (queryError) throw queryError;
      assertCurrent();
      const ownedSites = data || [];
      setSites(LEGAL_ACCEPTANCE_PREVIEW?ownedSites.map(site=>({...site,legalPublicationStatus:site.status==="published"?"unknown":"private"})):ownedSites);
      const legalStatuses=LEGAL_ACCEPTANCE_PREVIEW?readPublicationStatuses(supabase,ownedSites,controller.signal):Promise.resolve(ownedSites);
      const siteIds = ownedSites.map((site) => site.id);
      const [{ data: draftRows, error: draftIndexError }, countResults] = await Promise.all([
        siteIds.length
          ? supabase.from("site_drafts").select("id,project_id,updated_at,package_id,document").in("project_id", siteIds).eq("owner_user_id", user.id).order("updated_at", { ascending: false }).abortSignal(controller.signal)
          : Promise.resolve({ data: [], error: null }),
        mapSiteReads(ownedSites,4,controller.signal,async (site) => {
        const [{ count: legacyCount, error: legacyError }, { count: structuredCount, error: structuredError }] = await Promise.all([
          supabase.from("site_enquiries")
            .select("id", { count: "exact", head: true })
            .eq("project_id", site.id)
            .eq("owner_user_id", user.id)
            .abortSignal(controller.signal),
          supabase.from("site_form_submissions")
            .select("id", { count: "exact", head: true })
            .eq("project_id", site.id)
            .abortSignal(controller.signal)
        ]);
        const failed = legacyError || structuredError;
        return [site.id, failed || !Number.isSafeInteger(legacyCount) || !Number.isSafeInteger(structuredCount) ? null : legacyCount + structuredCount];
        })
      ]);
      assertCurrent();
      if (draftIndexError) throw draftIndexError;
      const latestDraftBySite = {};
      for (const draft of draftRows || []) {
        if (draft?.project_id && !latestDraftBySite[draft.project_id]) latestDraftBySite[draft.project_id] = {id:draft.id,project_id:draft.project_id,updated_at:draft.updated_at,package_id:draft.package_id,hasEnquiries:canOpenSiteEnquiries(draft.package_id,draft.document)};
      }
      const currentCacheKeys = new Set(Object.values(latestDraftBySite).map((draft) => user.id + ":" + draft.id + ":" + String(draft.updated_at || "")));
      for (const cacheKey of thumbnailPreviewCacheRef.current.keys()) {
        if (!currentCacheKeys.has(cacheKey)) thumbnailPreviewCacheRef.current.delete(cacheKey);
      }
      const checkedSites=await legalStatuses;
      assertCurrent();
      setSites(checkedSites);
      setSiteDraftIndex(latestDraftBySite);
      setEnquiryCounts(Object.fromEntries(countResults));
      // Refresh saved-site covers after any My Sites reload so the latest draft revision is shown.
      setPreviewRevision((revision) => revision + 1);
    } catch (reason) {
      if(request.isCurrent())setError(controller.signal.aborted||reason?.name === "AbortError"
        ? "Loading your websites took too long. Check your connection and try again."
        : reason.message || "Could not load your websites.");
    } finally {
      window.clearTimeout(requestTimeout);
      if(request.finish())setLoading(false);
    }
  }, [user.id,siteListRead]);

  const loadBillingStatuses = useCallback(async () => {
    if (IS_PRODUCTION_DEPLOYMENT) setProductionBillingChecked(false);
    setBillingLoading(true);
    setBillingError("");
    try {
      const [{ data, error: requestError }, { data: detailRows, error: detailError }] = await Promise.all([
        supabase.rpc("get_my_site_billing_statuses"),
        supabase.from("site_billing_accounts")
          .select("project_id,billing_plan_id,billing_period_start,billing_period_end,amount_minor,currency,pricing_version,last_payment_at")
          .eq("owner_user_id", user.id),
      ]);
      if (requestError) throw requestError;
      const detailsByProject = new Map((Array.isArray(detailRows) ? detailRows : []).map((row) => [row.project_id, row]));
      setBillingAccounts((Array.isArray(data) ? data : []).map((account) => ({
        ...account,
        ...(detailsByProject.get(account.project_id) || {}),
      })));
      if (detailError) setBillingError("Some plan details could not be loaded. Refresh before making a billing decision.");
      if (IS_PRODUCTION_DEPLOYMENT) setProductionBillingChecked(!detailError && Array.isArray(data) && Array.isArray(detailRows));
    } catch (reason) {
      setBillingError(reason?.message || "Billing information is temporarily unavailable.");
    } finally {
      setBillingLoading(false);
    }
  }, [user.id]);

  useEffect(() => {
    if (screen === "billing" || screen === "publish-plans") void loadBillingStatuses();
  }, [screen, loadBillingStatuses]);

  const billingByProject = useMemo(() => new Map(billingAccounts.map((account) => [account.project_id, account])), [billingAccounts]);

  const loadPaymentHistory = useCallback(async () => {
    if (!BILLING_HISTORY_AVAILABLE) {
      setPaymentHistory([]);
      setPaymentHistoryError("");
      setPaymentHistoryLoading(false);
      return;
    }
    setPaymentHistoryLoading(true);
    setPaymentHistoryError("");
    setPaymentHistory(previous => previous.map(order => ({ ...order, refundReviewChecked: false })));
    try {
      const liveHistory = IS_PRODUCTION_DEPLOYMENT && SITE_PRODUCTION_PAYMENT_LANE_ENABLED;
      const { data, error: requestError } = await supabase.rpc(liveHistory ? "get_my_site_live_payment_history" : "get_my_site_publishing_payment_history", {
        p_project_id: null,
        p_limit: 50,
      });
      if (requestError || !Array.isArray(data)) throw new Error("Payment history could not be verified.");
      const orders = data;
      const reviewOrderIds = [...new Set(orders.filter(item => item.customer_payment_status === "paid" || item.order_status === "failed").map(item => item.order_id))];
      if ((liveHistory || SITE_TEST_PAYMENT_REPLACEMENT_ENABLED) && reviewOrderIds.length) {
        // Preserve payment history even if the separate review lookup fails.
        setPaymentHistory(attachRefundReviews(orders, null, {live: liveHistory, confirmed: false}));
        try {
          const { data: reviews, error: reviewError } = await supabase.rpc(liveHistory ? "get_my_site_live_refund_reviews" : "get_my_test_refund_reviews", {p_order_ids: reviewOrderIds});
          const attached = attachRefundReviews(orders, reviews, {live: liveHistory, confirmed: !reviewError});
          setPaymentHistory(attached);
          if (attached.some(item => !item.refundReviewChecked)) setPaymentHistoryError("Review status could not be verified. Your payment history is still shown. Refresh Billing before requesting a review.");
        } catch {
          setPaymentHistoryError("Review status could not be verified. Your payment history is still shown. Refresh Billing before requesting a review.");
        }
      } else {
        setPaymentHistory(attachRefundReviews(orders, [], {live: liveHistory, confirmed: false}));
      }
    } catch {
      setPaymentHistoryError("Payment history is temporarily unavailable. Do not repeat a payment while its status is uncertain.");
    } finally {
      setPaymentHistoryLoading(false);
    }
  }, []);

  const requestLiveRefundReview = (item) => {
    if (!IS_PRODUCTION_DEPLOYMENT || !SITE_PRODUCTION_PAYMENT_LANE_ENABLED || refundRequestLock.current || paymentHistoryLoading || !canRequestLiveRefundReview(item)) return;
    setRefundReviewTarget({ id: item.order_id, kind: item.order_kind });
  };

  const submitRefundReview = async (raw) => {
    if (!refundReviewTarget || refundRequestLock.current) return;
    const item = paymentHistory.find(order => order.order_id === refundReviewTarget.id && order.order_kind === refundReviewTarget.kind);
    setRefundReviewTarget(null);
    if (!IS_PRODUCTION_DEPLOYMENT || !SITE_PRODUCTION_PAYMENT_LANE_ENABLED || paymentHistoryLoading || !item || !canRequestLiveRefundReview(item)) return;
    const reason = normalizeRefundReason(raw);
    if (!reason) {
      setPaymentHistoryError("Describe the issue in 10 to 1000 characters so support can review it.");
      return;
    }
    refundRequestLock.current = true;
    setPaymentHistoryLoading(true);
    setPaymentHistoryError("");
    setPaymentHistory(previous => previous.map(order => order.order_id === item.order_id && order.order_kind === item.order_kind ? {...order, refundReviewChecked: false} : order));
    try {
      const { data: reviewId, error: requestError } = await supabase.rpc("request_my_site_live_refund_review", {p_order_id: item.order_id, p_order_kind: item.order_kind, p_reason: reason});
      if (requestError || !isReviewId(reviewId)) throw new Error("review_unconfirmed");
      setNotice("Review request recorded. It does not confirm a refund. Check Billing for updates.");
      await loadPaymentHistory();
    } catch {
      await loadPaymentHistory();
      setPaymentHistory(previous => previous.map(order => order.order_id === item.order_id && order.order_kind === item.order_kind && !order.refundReview ? {...order, refundReviewChecked: false} : order));
      setPaymentHistoryError("The review request could not be confirmed. Check Billing before submitting again; contact support if it is still unavailable.");
    } finally {
      refundRequestLock.current = false;
      setPaymentHistoryLoading(false);
    }
  };

  useEffect(() => {
    if (screen === "billing" && BILLING_HISTORY_AVAILABLE && !COMMERCIAL_CHECKOUT_UI) void loadPaymentHistory();
  }, [screen, loadPaymentHistory]);

  useEffect(() => {
    if (!IS_PRODUCTION_DEPLOYMENT || !activeDraft?.projectId || !activeDraft?.draftId) return;
    try {
      const raw = window.localStorage.getItem("bringmyweb:production-payment-pending:" + activeDraft.projectId);
      if (!raw) return;
      const pending = JSON.parse(raw);
      if (pending?.projectId === activeDraft.projectId && pending?.draftId === activeDraft.draftId && ["created", "verification", "fulfillment", "publish"].includes(pending.phase)) {
        setProductionPublicationPending(pending);
      }
    } catch { /* corrupted session recovery metadata is ignored safely */ }
  }, [activeDraft?.projectId, activeDraft?.draftId]);

  useEffect(() => {
    if (!activeDraft?.projectId) return;
    try {
      const raw = window.localStorage.getItem("bringmyweb:upgrade-pending:" + activeDraft.projectId);
      if (!raw) return;
      const pending = JSON.parse(raw);
      if (pending?.projectId === activeDraft.projectId && pending?.orderRecordId) {
        setUpgradePendingOrder(pending);
      }
    } catch { /* corrupted upgrade recovery metadata is ignored safely */ }
  }, [activeDraft?.projectId]);

  const loadTestPaymentTransactions = useCallback(async () => {
    const scope = activeHistoryScope;
    // Ignore callbacks retained by a different website or previous account.
    if (scope !== latestHistoryScope.current) return;
    const generation = ++testHistoryGeneration.current;
    const isCurrent = () => generation === testHistoryGeneration.current && latestHistoryScope.current === scope;
    // The Test Mode ledger is not part of the Production baseline. Do not call
    // its RPC unless the separately gated sandbox lane is explicitly enabled.
    if (!SITE_TEST_PAYMENT_LANE_ENABLED) {
      setTestPaymentTransactions([]);
      setBlockedPlanOrder(null);
      setTestHistoryScope(null);
      setTestPaymentError("");
      setTestPaymentLoading(false);
      return;
    }
    if (!activeDraft?.projectId) {
      setTestHistoryScope(null);
      setTestPaymentLoading(false);
      return;
    }
    setTestHistoryScope(null);
    setTestPaymentLoading(true);
    setTestPaymentError("");
    try {
      const { data, error: requestError } = await supabase.rpc("get_my_site_test_payment_transactions", {
        p_project_id: activeDraft.projectId,
      });
      if (!isCurrent()) return;
      if (requestError) throw requestError;
      if (!Array.isArray(data)) throw new Error("Order history could not be confirmed.");
      const history = data;
      const openOrder = SITE_TEST_RENEWAL_READY ? selectBlockingTestOrder(history) : history.find((item) =>
        ["pending", "requesting", "provider_unknown", "created", "paid"].includes(item.order_status)
      );
      setTestPaymentTransactions(history);
      setTestHistoryScope(scope);
      if (openOrder) {
        const existingPlan = PUBLISHING_PLANS.find((entry) => entry.id === openOrder.plan_id);
        setBlockedPlanOrder({ ...openOrder, plan: existingPlan || null });
      } else {
        setBlockedPlanOrder(null);
      }
    } catch (reason) {
      if (isCurrent()) setTestPaymentError(reason?.message || "Test Mode transaction details are unavailable. The payment service may not yet be enabled in Preview.");
    } finally {
      if (isCurrent()) setTestPaymentLoading(false);
    }
  }, [activeDraft?.projectId, activeHistoryScope]);

  const reconcileTestPaymentTransaction = useCallback(async (transactionId, targetProjectId=activeDraft?.projectId) => {
    if (!transactionId || reconcilingTransactionId) return {ok:false};
    setReconcilingTransactionId(transactionId);
    setTestPaymentError("");
    try {
      const { data, error: requestError } = await supabase.functions.invoke("reconcile-site-test-payment-order", {
        body: { orderId: transactionId },
      });
      if (requestError) throw requestError;
      if (data?.payment === "verified" && data?.published === true) {
        const status=LEGAL_ACCEPTANCE_PREVIEW?await readPublicationStatus(supabase,targetProjectId):"live";
        setNotice(status==="held"?POLICY_HOLD_MESSAGE:status!=="live"?PUBLICATION_CHECK_MESSAGE:data.duplicate
          ? "This payment was already reconciled. Your existing publication and paid access are confirmed."
          : "Payment verified with Razorpay Test Mode. Your saved website's paid publishing access is now repaired.");
        if(status!=="live"&&targetProjectId===activeDraft?.projectId)setPublishedUrl("");
        setEntitlementRefresh(value=>value+1);
      } else if (data?.payment === "not_paid") {
        setNotice("Razorpay confirms this order is not paid. No publishing access was granted and no new payment was created.");
      } else if (data?.payment === "manual_review") {
        throw new Error("The provider returned conflicting payment records. This order is preserved for manual review; do not pay again.");
      } else if (data?.payment === "captured_publication_pending") {
        setNotice("Payment capture is confirmed, but publication repair is still pending. Your paid order is preserved; do not pay again. Retry reconciliation from this screen.");
      } else if (data?.payment === "awaiting_verified_webhook") {
        setNotice("Razorpay has not returned a captured payment record yet. The order remains preserved while signed webhook confirmation is pending; do not pay again.");
      } else {
        setNotice("The provider order was checked, but its payment state is not yet confirmed. No new payment was created; retry reconciliation later.");
      }
      if(targetProjectId===activeDraft?.projectId)await loadTestPaymentTransactions();
      await loadSites();
      return {ok:true,payment:data?.payment};
    } catch (reason) {
      const detail = typeof reason?.message === "string" && /manual review|conflicting payment records/i.test(reason.message)
        ? reason.message
        : "Payment reconciliation could not be completed. The existing order is preserved; do not pay again. Retry reconciliation later.";
      setTestPaymentError(detail);
      return {ok:false};
    } finally {
      setReconcilingTransactionId("");
    }
  }, [loadTestPaymentTransactions, loadSites, reconcilingTransactionId, activeDraft?.projectId]);

  useEffect(() => {
    // Rehydrate any open/paid order whenever the owner returns to plan selection.
    // A browser reload must not hide an order that still blocks a new intent.
    if (screen === "publish-plans" || screen === "test-payments") {
      void loadTestPaymentTransactions();
    }
  }, [screen, loadTestPaymentTransactions]);

  const loadSiteThumbnail = useCallback(async (site) => {
    const draft = siteDraftIndex[site.id];
    if (!draft?.id) throw new Error("No saved website draft is available.");
    const cacheKey = user.id + ":" + draft.id + ":" + String(draft.updated_at || site.updated_at || "");
    const cached = thumbnailPreviewCacheRef.current.get(cacheKey);
    if (cached) {
      // Refresh recency without issuing another owner-scoped draft request.
      thumbnailPreviewCacheRef.current.delete(cacheKey);
      thumbnailPreviewCacheRef.current.set(cacheKey, cached);
      return cached;
    }
    const pending = withSitePreviewDeadline(async () => {
      const loaded = await loadRegisteredTemplateDraft(adapter, draft.id);
      if (!loaded) throw new Error("The saved website draft could not be loaded.");
      const templatePackage = getSiteStudioTemplate(loaded.packageId);
      if (!templatePackage) throw new Error("The saved website template is not installed.");
      return { ownerId: user.id, templatePackage, document: loaded.document, assetUrls: await resolveSiteAssetUrls(loaded.document, site.id) };
    });
    thumbnailPreviewCacheRef.current.set(cacheKey, pending);
    try {
      const result = await pending;
      // Bound retained preview documents after requests settle. Eviction never
      // changes a mounted preview or bypasses the existing draft revision key.
      const cache = thumbnailPreviewCacheRef.current;
      if(cache.get(cacheKey)===pending)while (cache.size > 24) cache.delete(cache.keys().next().value);
      return result;
    } catch (reason) {
      if (thumbnailPreviewCacheRef.current.get(cacheKey) === pending) thumbnailPreviewCacheRef.current.delete(cacheKey);
      throw reason;
    }
  }, [siteDraftIndex, user.id]);

  useEffect(() => { void loadSites(); }, [loadSites]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const requestedPage = params.get("page");
    const projectId = params.get("project");
    const restorablePages = ["site-preview", "privacy-settings", "publish-plans", "test-payments", "editor-mode", "easy-editor", "advanced-editor", "professional-editor", "inbox"];
    if (!restorablePages.includes(requestedPage) || !projectId) return undefined;
    let active = true;
    const request = beginWebsiteLoad();
    const restoreRoute = async () => {
      setBusy(true); setError("");
      try {
        const { data: site, error: siteError } = await withWorkspaceRequestTimeout(
          supabase.from("site_projects").select("id,name,slug,status,updated_at").eq("id", projectId).eq("owner_user_id", user.id).maybeSingle(),
          "Restoring your website"
        );
        if (siteError) throw siteError;
        if (!site) throw new Error("This website is unavailable in your workspace.");
        if (requestedPage === "inbox") {
          if (!active || !request.isCurrent()) return;
          // Reuse the normal inbox loader after owner-scoped project restoration.
          await openEnquiries(site);
          return;
        }
        const { data: draft, error: draftError } = await withWorkspaceRequestTimeout(
          supabase.from("site_drafts").select("id").eq("project_id", site.id).eq("owner_user_id", user.id).order("updated_at", { ascending: false }).limit(1).maybeSingle(),
          "Finding your website draft"
        );
        if (draftError) throw draftError;
        if (!draft?.id) throw new Error("No editable draft was found for this website.");
        const loaded = await withWorkspaceRequestTimeout(loadRegisteredTemplateDraft(adapter, draft.id), "Loading your saved website");
        if (!loaded) throw new Error("The saved website draft could not be restored.");
        if (!active || !request.isCurrent()) return;
        const recovery=["editor-mode","easy-editor"].includes(requestedPage)?loadBioRecovery(loaded,site.id):{status:"none"};
        const urls = await loadActiveSiteAssetUrls(recovery.document||loaded.document, site.id, request);
        if (active) commitLoadedWebsite(request, {...loaded,recovery}, site.id, urls, site.status);
      } catch (reason) { if (active && request.isCurrent()) { setError(reason.message || "Could not restore this Site Studio page."); setScreen("sites"); } }
      finally { if (active && request.finish()) { setBusy(false); setRouteRestoring(false); } }
    };
    void restoreRoute();
    return () => { active = false; request.cancel(); };
  // Initial URL restoration only; subsequent in-app navigation is handled by the screen state.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);


  // A server result belongs to one account and one selected website.
  // Paid access is independent of new trial activation. Fail closed on errors.
  useEffect(() => {
    if (screen !== "publish-plans" || !activeDraft?.projectId) {
      setTrialEntitlement(null);
      return undefined;
    }
    const projectId = activeDraft.projectId;
    const ownerId = user.id;
    const put = (state) => setTrialEntitlement({ ...state, projectId, ownerId });
    if ((IS_PRODUCTION_DEPLOYMENT && !SITE_PRODUCTION_ENTITLEMENT_STATUS_READY) || (!ACCESS_PASS_UI && !SITE_TRIAL_ACTIVATION_ENABLED && !SITE_PRODUCTION_PAYMENT_LANE_ENABLED && !SITE_TEST_PAYMENT_LANE_ENABLED)) {
      put({ status: "not_released", type: null, expiresAt: null, error: false });
      return undefined;
    }
    let current = true;
    put({ status: "checking", type: null, expiresAt: null, error: false });
    Promise.resolve(supabase.rpc("get_my_site_publishing_entitlement", {p_project_id: projectId}))
      .then(({ data, error: statusError }) => { if (current) put(normalizeEntitlement(data, statusError)); })
      .catch((reason) => { if (current) put(normalizeEntitlement(null, reason)); });
    return () => { current = false; };
  }, [screen, activeDraft?.projectId, user.id, entitlementRefresh]);

  // Keep in-app screens in browser history so Android/browser Back returns to
  // the previous Site Studio screen instead of leaving the workspace.
  const screenHistoryRef = React.useRef(false);
  const screenUrlRef = React.useRef(window.location.href);
  const initialScreenHistoryRef = React.useRef(true);
  useEffect(() => {
    const allowed = ["sites", "templates", "template-preview", ...(COMMERCIAL_PRICING_PREVIEW ? ["template-start"] : []), "site-preview", "privacy-settings", "publish-plans", "test-payments", "editor-mode", "editor", "easy-editor", "advanced-editor", "professional-editor", "inbox", "profile", "billing", "test-payments", ...(AFFILIATE_ENABLED ? ["affiliate"] : [])];
    const url = new URL(window.location.href);
    const requested = url.searchParams.get("page");
    const previous=window.history.state;
    if(previous?.siteStudioScreen===requested&&["editor-mode","easy-editor"].includes(requested))window.history.replaceState({...previous,siteStudioScreen:requested},"",url.href);
    else window.history.replaceState({ siteStudioScreen: allowed.includes(requested) ? requested : "sites" }, "", url.href);
    screenUrlRef.current = url.href;
    const handlePopState = () => {
      const currentUrl = new URL(window.location.href);
      // Same-URL subpanel history belongs to the local editor (including Android Back).
      if(currentUrl.href===screenUrlRef.current && currentUrl.searchParams.get("page")===screenRef.current) return;
      screenHistoryRef.current = true;
      const candidate = currentUrl.searchParams.get("page");
      const requestedNext = allowed.includes(candidate) ? candidate : "sites";
      // History must not reopen a business dashboard using a different or closed project lease.
      const binding = activeImageLeaseRef.current;
      const next = requestedNext === "editor-mode" && (!binding?.lease?.isCurrent() || currentUrl.searchParams.get("project") !== binding.projectId) ? "sites" : requestedNext;
      if (next === "publish-plans" || next === "test-payments") setTestPaymentLoading(true);
      const editingScreens = ["editor", "easy-editor", "advanced-editor", "professional-editor", "editor-mode"];
      if (editingScreens.includes(screenRef.current) && editorDirtyRef.current && (next !== screenRef.current || currentUrl.searchParams.get("project") !== activeImageLeaseRef.current?.projectId)) {
        const leave = window.confirm("You have unsaved website changes. Leave this editor without saving?");
        if (!leave) {
          screenHistoryRef.current = false;
          window.history.pushState({ siteStudioScreen: screenRef.current }, "", screenUrlRef.current);
          return;
        }
      }
      if(editingScreens.includes(screenRef.current)&&editorDirtyRef.current&&binding?.owner===user.id&&binding?.projectId&&binding?.draftId)clearBioRecovery(bioTabStorage(),bioRecoveryScope(user.id,binding.projectId,binding.draftId));
      // Payment history must never reopen against a different loaded project.
      // Reuse the owner-scoped initial restoration for an earlier site's URL.
      if(["publish-plans","test-payments"].includes(next)){
        const historyProject=currentUrl.searchParams.get("project");
        if(!historyProject){
          currentUrl.searchParams.delete("page");
          window.history.replaceState({siteStudioScreen:"sites"},"",currentUrl.href);
          screenUrlRef.current=currentUrl.href;
          setScreen("sites");
          return;
        }
        if(binding?.owner!==user.id||binding?.projectId!==historyProject||!binding?.lease?.isCurrent()){
          window.location.reload();
          return;
        }
      }
      // Inbox history must restore the exact owned project, not a stale draft or inbox.
      if (next === "inbox") {
        if (currentUrl.searchParams.get("project")) {
          window.location.reload();
          return;
        }
        currentUrl.searchParams.delete("page");
        window.history.replaceState({siteStudioScreen:"sites"},"",currentUrl.href);
        screenUrlRef.current=currentUrl.href;
        setScreen("sites");
        setInboxSite(null);
        return;
      }
      screenUrlRef.current = currentUrl.href;
      const templateId = currentUrl.searchParams.get("template");
      if (templateId && activeTemplatePackages.some((item) => item.manifest.packageId === templateId)) setSelectedTemplateId(templateId);
      if (next==="template-start" || next==="template-preview") {
        const palette=currentUrl.searchParams.get("palette")||"";
        setPreviewThemePreset(getTemplatePreviewPalettes(templateId).some(p=>p.id===palette)?palette:"");
        if(next==="template-start")setTemplateStartSource(currentUrl.searchParams.get("from")==="preview"?"template-preview":"templates");
      }
      setScreen(next);
      if (next === "sites") setInboxSite(null);
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);
  useEffect(() => {
    if (initialScreenHistoryRef.current) { initialScreenHistoryRef.current = false; return; }
    if (screenHistoryRef.current) { screenHistoryRef.current = false; return; }
    const url = new URL(window.location.href);
    if (screen === "sites") { url.searchParams.delete("page"); url.searchParams.delete("project"); url.searchParams.delete("template"); }
    else {
      url.searchParams.set("page", screen);
      const projectId = workspaceHistoryProject(screen,activeDraft?.projectId,inboxSite?.id);
      if (["site-preview", "privacy-settings", "publish-plans", "test-payments", "editor-mode", "editor", "easy-editor", "advanced-editor", "professional-editor", "inbox"].includes(screen) && projectId) url.searchParams.set("project", projectId);
      else url.searchParams.delete("project");
      if (screen === "template-preview" || screen === "template-start") {
        url.searchParams.set("template", selectedTemplateId);
        if(getTemplatePreviewPalettes(selectedTemplateId).some(p=>p.id===previewThemePreset))url.searchParams.set("palette",previewThemePreset);
        else url.searchParams.delete("palette");
        if(screen==="template-start")url.searchParams.set("from",templateStartSource==="template-preview"?"preview":"gallery");
        else url.searchParams.delete("from");
      } else { url.searchParams.delete("template");url.searchParams.delete("palette");url.searchParams.delete("from"); }
    }
    if(screen==="sites"){url.searchParams.delete("palette");url.searchParams.delete("from");}
    const nextUrl = url.pathname + url.search + url.hash;
    if(new URL(nextUrl,window.location.origin).href===window.location.href){screenUrlRef.current=window.location.href;return;}
    const previousUrl=new URL(window.location.href);
    const sameTemplateScreen=["template-preview","template-start"].includes(screen)&&previousUrl.searchParams.get("page")===screen&&previousUrl.searchParams.get("template")===selectedTemplateId;
    if((screen==="editor-mode"&&replaceTemplateStartHistory.current)||sameTemplateScreen){
      replaceTemplateStartHistory.current=false;
      window.history.replaceState({siteStudioScreen:screen},"",nextUrl);
    }else window.history.pushState({ siteStudioScreen: screen }, "", nextUrl);
    screenUrlRef.current = new URL(nextUrl, window.location.origin).href;
  }, [screen, activeDraft?.projectId, inboxSite?.id, selectedTemplateId, previewThemePreset, templateStartSource]);

  const showTemplateStart = (packageId,paletteId,source) => {
    if(busy||templateStartLock.current||!availableTemplatePackages.some(p=>p.manifest.packageId===packageId&&p.metadata.status==="active"))return;
    setError("");setNotice("");setSelectedTemplateId(packageId);
    setPreviewThemePreset(getTemplatePreviewPalettes(packageId).some(p=>p.id===paletteId)?paletteId:"");
    setTemplateStartSource(source==="template-preview"?"template-preview":"templates");
    setScreen("template-start");
  };

  const createSite = async (packageId = selectedTemplateId, documentOverride = null, throwOnError = false) => {
    const request = beginWebsiteLoad();
    setRouteRestoring(false);
    setBusy(true); setError(""); setNotice("");
    try {
      if (packageId === "tpl_imported_website_v1") {
        throw new Error("HTML importing is temporarily paused. Existing imported websites remain available.");
      }
      const templatePackage = getSiteStudioTemplate(packageId);
      if (!templatePackage || templatePackage.metadata.status !== "active") throw new Error("This template is not currently available.");
      const { manifest, defaultDocument, metadata } = templatePackage;
      const { data, error: createError } = await supabase.rpc("create_site_draft", {
        p_name: "My " + metadata.name,
        p_package_id: manifest.packageId,
        p_package_version: manifest.packageVersion,
        p_schema_version: manifest.documentSchemaVersion,
        p_document: { ...clone(documentOverride || defaultDocument), metadata: { ...((documentOverride || defaultDocument).metadata || {}), templatePackageId: manifest.packageId, templatePackageVersion: manifest.packageVersion } }
      });
      if (createError) throw createError;
      const created = Array.isArray(data) ? data[0] : data;
      if (!created?.site_draft_id || !created?.project_id) throw new Error("The server did not return the new website IDs.");
      if (!request.isCurrent()) return;
      const loaded = await loadRegisteredTemplateDraft(adapter, created.site_draft_id);
      if (!loaded) throw new Error("The new website draft could not be loaded.");
      if (!request.isCurrent()) return;
      const urls = await loadActiveSiteAssetUrls(loaded.document, created.project_id, request);
      if (!commitLoadedWebsite(request, loaded, created.project_id, urls)) return;
      request.finish();
      setBusy(false);
      if(screenRef.current==="template-start")replaceTemplateStartHistory.current=true;
      setScreenState("editor-mode");
      setNotice("Your private " + metadata.name + " website draft is ready.");
      void loadSites();
    } catch (reason) { if (request.isCurrent()) { request.lease.dispose(); setError(reason.message || "Could not create your website."); if (throwOnError) throw reason; } }
    finally { if (request.finish()) setBusy(false); }
  };

  const openSite = async (site, destination = "editor-mode") => {
    const request = beginWebsiteLoad();
    setRouteRestoring(false);
    setBusy(true); setError(""); setNotice("");
    try {
      // Resolve the owner's draft directly instead of relying on nested
      // relation data from the My Sites list response.
      const { data: draft, error: draftError } = await withWorkspaceRequestTimeout(
        supabase
          .from("site_drafts")
          .select("id")
          .eq("project_id", site.id)
          .eq("owner_user_id", user.id)
          .order("updated_at", { ascending: false })
          .limit(1)
          .maybeSingle(),
        "Finding your website draft"
      );
      if (draftError) throw draftError;
      if (!draft?.id) throw new Error("No editable draft was found for this website.");
      const loaded = await withWorkspaceRequestTimeout(
        loadRegisteredTemplateDraft(adapter, draft.id),
        "Loading your saved website"
      );
      if (!loaded) throw new Error("The draft could not be found.");
      if (!request.isCurrent()) return;
      const recovery=loadBioRecovery(loaded,site.id);
      const urls = await loadActiveSiteAssetUrls(recovery.document||loaded.document, site.id, request);
      if (!commitLoadedWebsite(request, {...loaded,recovery}, site.id, urls, site.status)) return;
      if (destination === "test-payments" && COMMERCIAL_PRICING_PREVIEW) {
        setTestPaymentLoading(true);
        setScreenState("test-payments");
      } else if (destination === "publish-plans") {
        setTestPaymentLoading(true);
        setScreenState("publish-plans");
      } else setScreenState("editor-mode");
    } catch (reason) { if (request.isCurrent()) { request.lease.dispose(); setError(reason.message || "Could not open this website."); } }
    finally { if (request.finish()) setBusy(false); }
  };

  const openEnquiries = async (site) => {
    const requestId = ++inboxRequestRef.current;
    setInboxSite(site); setInboxPackageId(""); setScreen("inbox"); setInboxLoading(true); setError(""); setEnquiries([]); setStructuredSubmissions([]);
    setEnquirySearch(""); setEnquiryTypeFilter("all"); setEnquiryContactFilter("all"); setEnquirySort("newest"); setSubmissionStatusFilter("all");
    try {
      try {
        const { data: draftMeta, error: draftMetaError } = await withWorkspaceRequestTimeout(supabase
          .from("site_drafts")
          .select("id")
          .eq("project_id", site.id)
          .eq("owner_user_id", user.id)
          .order("updated_at", { ascending: false })
          .limit(1)
          .maybeSingle(),"Finding your enquiry template");
        if (draftMetaError) throw draftMetaError;
        if (draftMeta?.id && requestId === inboxRequestRef.current) {
          const draftRecord = await withWorkspaceRequestTimeout(loadRegisteredTemplateDraft(adapter, draftMeta.id),"Loading your enquiry template");
          if (requestId === inboxRequestRef.current) setInboxPackageId(draftRecord?.packageId || "");
        }
      } catch {
        // The private enquiry inbox remains available even if package metadata cannot be resolved.
      }
      if (requestId !== inboxRequestRef.current) return;
      const [{ data, count:legacyTotal,error: queryError }, { data: structuredRows,count:structuredTotal,error: structuredError }] = await Promise.all([
        withWorkspaceRequestTimeout(supabase.from("site_enquiries")
          .select("id,sender_name,sender_email,sender_phone,message,created_at",{count:"exact"})
          .eq("project_id", site.id)
          .eq("owner_user_id", user.id)
          .order("created_at", { ascending: false }),"Loading your enquiries"),
        withWorkspaceRequestTimeout(supabase.from("site_form_submissions")
          .select("id,form_id,form_version,form_title_snapshot,answers_snapshot,summary_snapshot,status,submitted_at,expires_at,retention_anchor_pending",{count:"exact"})
          .eq("project_id", site.id)
          .order("submitted_at", { ascending: false }),"Loading your form responses")
      ]);
      if (queryError) throw queryError;
      if (structuredError) throw structuredError;
      if (requestId === inboxRequestRef.current) setEnquiries(data || []);
      if (requestId === inboxRequestRef.current) setStructuredSubmissions(structuredRows || []);
      if (requestId === inboxRequestRef.current) setEnquiryCounts((current) => ({ ...current, [site.id]: Number.isSafeInteger(legacyTotal)&&Number.isSafeInteger(structuredTotal)?legacyTotal+structuredTotal:null }));
    } catch (reason) {
      if (requestId === inboxRequestRef.current) setError(reason.message || "Could not load enquiries.");
    } finally {
      if (requestId === inboxRequestRef.current) setInboxLoading(false);
    }
  };

  const updateStructuredSubmissionStatus = async (submission, status) => {
    if (!inboxSite?.id || !submission?.id) return;
    const requestId=inboxRequestRef.current;
    setError("");
    try {
      const { data, error: updateError } = await supabase
        .from("site_form_submissions")
        .update({ status })
        .eq("id", submission.id)
        .eq("project_id", inboxSite.id)
        .select("id,status")
        .maybeSingle();
      if (updateError) throw updateError;
      if (!data?.id) throw new Error("This response could not be updated. Refresh the inbox and try again.");
      if (requestId === inboxRequestRef.current) setStructuredSubmissions(current => current.map(item => item.id === data.id ? { ...item, status: data.status } : item));
    } catch (reason) {
      if (requestId === inboxRequestRef.current) setError(reason.message || "Could not update this form response.");
    }
  };

  const completeEditorExit = (target) => {
    setEditorDirty(false);
    setScreen(target);
    if (target === "sites") void loadSites();
  };
  const requestEditorExit = (target) => {
    if (editorDirty) { setDiscardTarget({ screen, target }); return; }
    completeEditorExit(target);
  };
  const exitEditor = () => requestEditorExit("sites");
  const resolveEditorDiscard = (approved) => {
    const pending = discardTarget;
    setDiscardTarget(null);
    if (approved === true && pending?.screen === screen) {if(CREATIVE_PACKAGES.includes(activeDraft?.packageId))clearBioRecovery(bioTabStorage(),bioRecoveryScope(user.id,activeDraft.projectId,activeDraft.draftId));completeEditorExit(pending.target);}
  };
  const editorDiscardDialog = discardTarget?.screen === screen ? <PaymentConsentDialog request={{kind:"discard",title:"Discard unsaved changes?",message:"Your changes since the last save will be lost. Your previously saved website is safe."}} onResolve={resolveEditorDiscard}/> : null;

  // Capture this render's exact binding, not a later editor's mutable ref.
  const renderedDraftBinding = activeImageLeaseRef.current;
  const assertRenderedDraft = () => assertWorkspaceDraftBinding(renderedDraftBinding, activeImageLeaseRef.current, activeDraft, user.id);
  const saveDocument = async (document) => {
    if (!activeDraft) throw new Error("No active draft is open.");
    assertRenderedDraft();
    const service = createRegisteredTemplateDraftService(adapter, activeDraft.packageId);
    const result = await service.saveDraft({
      draftId: activeDraft.draftId,
      revision: activeDraft.revision,
      document
    });
    if (!result.ok) throw new Error(result.issues.map(issue=>issue.message).join(" "));
    assertRenderedDraft();
    if(CREATIVE_PACKAGES.includes(activeDraft.packageId))clearBioRecovery(bioTabStorage(),bioRecoveryScope(user.id,activeDraft.projectId,activeDraft.draftId));
    setActiveDraft({ ...activeDraft, revision: result.revision, document: result.document, recovery:undefined });
    setNotice("All changes saved.");
    return result;
  };

  const uploadImage = async (file) => {
    assertPrivateSiteAssetDelivery({ deploymentEnvironment: SITE_STUDIO_DEPLOYMENT_ENVIRONMENT, privateAssetDelivery: PRIVATE_ASSET_DELIVERY_ENABLED });
    if (!activeDraft?.projectId) throw new Error("Open a website before uploading images.");
    const projectId = activeDraft.projectId;
    const imageScope = assertRenderedDraft();
    const optimized = await optimizeSiteImage(file, { maxBytes: MAX_ASSET_UPLOAD_BYTES });
    if (!imageScope.lease.isCurrent()) throw new Error("Website selection has changed.");
    if (!optimized || !IMAGE_ALLOWED_TYPES.includes(optimized.type) || !Number.isSafeInteger(optimized.size) || optimized.size < 1 || optimized.size > MAX_ASSET_UPLOAD_BYTES) throw new Error("The optimized image must be 3 MiB or smaller.");
    // Upload is independently gated, and cannot proceed unless Preview reads
    // have been configured. No fallback after selecting the R2 lane.
    if (R2_UPLOAD_REQUESTED) {
      if (!R2_READ_ENDPOINT || imageScope?.projectId !== projectId || imageScope?.owner !== user.id || !imageScope.lease.isCurrent()) {
        throw new Error("Secure image uploading is not available for this website.");
      }
      const result = await uploadScopedR2Image({
        endpoint: R2_READ_ENDPOINT, owner: user.id, projectId, lease: imageScope.lease, file: optimized,
        getSession: async () => {
          const { data, error } = await supabase.auth.getSession();
          if (error) throw error;
          return data.session;
        },
        upload: uploadR2SiteImage,
        randomUUID: () => window.crypto.randomUUID()
      });
      if (!imageScope.lease.isCurrent()) throw new Error("Image preview has changed.");
      setAssetUrls((current) => imageScope.lease.isCurrent() ? { ...current, [result.assetId]: result.publicUrl } : current);
      return result;
    }
    const randomId = window.crypto?.randomUUID?.() || (Date.now().toString(36) + Math.random().toString(36).slice(2));
    const assetId = "ast_" + randomId.replace(/-/g, "");
    const path = projectId + "/" + assetId;
    // Production native Storage must have a committed quota reservation. Preview
    // opts in only after the corresponding Testing001 package is installed.
    if (PRIVATE_ASSET_DELIVERY_ENABLED && (IS_PRODUCTION_DEPLOYMENT || import.meta.env.VITE_SITE_NATIVE_ASSET_QUOTA_ENABLED === "true")) {
      const { data: reservedPath, error: reservationError } = await supabase.rpc("reserve_native_site_asset_upload", { p_project_id: projectId, p_asset_id: assetId });
      if (reservationError) {
        const message = String(reservationError.message || "");
        if (message.includes("native_asset_account_capacity_reached")) throw new Error("Your image upload limit has been reached. Contact support for help.");
        if (message.includes("native_asset_platform_capacity_reached")) throw new Error("Image storage is temporarily full. Contact support for help.");
        throw new Error("Secure image upload is unavailable. Please try again later.");
      }
      if (reservedPath !== path || !imageScope.lease.isCurrent()) throw new Error("Website selection has changed or image upload could not be authorized.");
    }
    const { error: uploadError } = await supabase.storage.from(ASSET_BUCKET).upload(path, optimized, {
      cacheControl: "31536000",
      contentType: optimized.type,
      upsert: false
    });
    if (uploadError) throw uploadError;
    if (!imageScope.lease.isCurrent()) throw new Error("Image upload may have completed. Reopen the website.");
    if (PRIVATE_ASSET_DELIVERY_ENABLED) {
      const { data, error: signedUrlError } = await supabase.storage.from(ASSET_BUCKET).createSignedUrl(path, 3600);
      if (signedUrlError || !data?.signedUrl) throw signedUrlError || new Error("The uploaded image preview could not be prepared.");
      if (!imageScope.lease.isCurrent()) throw new Error("Website selection has changed.");
      setAssetUrls(current=>imageScope.lease.isCurrent()?{...current,[assetId]:data.signedUrl}:current);
      return { assetId, publicUrl: data.signedUrl };
    }
    const { data } = supabase.storage.from(ASSET_BUCKET).getPublicUrl(path);
    setAssetUrls(current=>imageScope.lease.isCurrent()?{...current,[assetId]:data.publicUrl}:current);
    return { assetId, publicUrl: data.publicUrl };
  };

  const openPreview = async (site) => {
    const request = beginWebsiteLoad();
    setRouteRestoring(false);
    setBusy(true); setError(""); setNotice("");
    try {
      const { data: draft, error: draftError } = await supabase
        .from("site_drafts")
        .select("id")
        .eq("project_id", site.id)
        .eq("owner_user_id", user.id)
        .order("updated_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (draftError) throw draftError;
      if (!draft?.id) throw new Error("No website draft is available to preview.");
      const loaded = await loadRegisteredTemplateDraft(adapter, draft.id);
      if (!loaded) throw new Error("The website draft could not be found.");
      if (!request.isCurrent()) return;
      const urls = await loadActiveSiteAssetUrls(loaded.document, site.id, request);
      if (!commitLoadedWebsite(request, loaded, site.id, urls, site.status)) return;
      setScreenState("site-preview");
    } catch (reason) {
      if (request.isCurrent()) { request.lease.dispose(); setError(reason.message || "Could not open the website preview."); }
    } finally {
      if (request.finish()) setBusy(false);
    }
  };

  // Every editor routes Publish through this plan-selection gate. A free-trial
  // claim publishes through the owner-bound RPC; paid plans publish only after
  // the server verifies a captured Razorpay Test Mode payment.
  const publish = async (savedDraft) => {
    if (!activeDraft) return;
    assertRenderedDraft();
    const draftToPublish = publicationDraft(activeDraft, savedDraft ?? activeDraft);
    setActiveDraft(draftToPublish);
    setError("");
    setNotice("");
    setTestPaymentLoading(true);
    setScreen("publish-plans");
  };

  const startTrialActivation = async () => {
    if (!activeDraft?.projectId || !activeDraft?.draftId || trialPublishLock.current || checkoutBusy || upgradeBusy) return;
    if (productionPublicationPending || upgradePendingOrder) {
      setError("An existing publishing or upgrade order needs verification. Open this website’s payment history before trying again.");
      return;
    }
    const action = trialAction(trialEntitlement, SITE_TRIAL_ACTIVATION_ENABLED) || complimentaryAction(trialEntitlement, ACCESS_PASS_UI);
    const paidAccess = activePaid(trialEntitlement);
    if (blockedPlanOrder && (blockedPlanOrder.order_status !== "paid" || !paidAccess)) {
      setError("An earlier order for this website needs verification. Your saved website and existing publishing time are protected.");
      return;
    }
    if (!action && !paidAccess) {
      setError("The server has not confirmed active access or free-trial eligibility. Refresh and try again.");
      return;
    }
    const draft = activeDraft;
    trialPublishLock.current = true;
    setTrialActivationBusy(true);
    setError("");
    setNotice("");
    try {
      if (!await reviewPublishingPolicies(draft)) return;
      // Production must claim explicitly; generic publication uses existing access.
      const args = {p_site_draft_id: draft.draftId, p_expected_revision: draft.revision};
      const { data, error: publishError } = await (IS_PRODUCTION_DEPLOYMENT && action === "activate"
        ? supabase.rpc("start_site_free_trial", args)
        : supabase.rpc("publish_site_version", args));
      if (publishError) {
        const message = String(publishError.message || publishError.details || "");
        if (/free_trial_not_released|site_publishing_entitlements_not_released/.test(message)) throw new Error("Publishing protection is not released yet. Your draft is safe.");
        if (/account_trial_already_claimed|account_trial_reconciliation_required/.test(message)) throw new Error("This account has already used its trial or has existing billing history. Check Billing before choosing a plan.");
        if (/site_draft_revision_conflict|site draft revision conflict/.test(message)) throw new Error("Your saved draft changed. Return to the editor and save before publishing.");
        if (/trial_expired_or_unavailable|publishing_entitlement_expired|paid publishing entitlement required/.test(message)) throw new Error("Publishing access could not be verified. Refresh the entitlement status before choosing a plan.");
        throw publishError;
      }
      const row = confirmedPublication(data, draft.projectId);
      if (!row) throw new Error("The server did not confirm the selected website. Check My Websites before retrying.");
      let verified = normalizeEntitlement(null, true);
      try {
        const refreshed = await supabase.rpc("get_my_site_publishing_entitlement", {p_project_id: draft.projectId});
        verified = normalizeEntitlement(refreshed.data, refreshed.error);
      } catch { /* Publication is confirmed; expiry is not. Never invent a date. */ }
      setTrialEntitlement({...verified, projectId: draft.projectId, ownerId: user.id});
      const publicStatus=LEGAL_ACCEPTANCE_PREVIEW?await readPublicationStatus(supabase,draft.projectId):"live";
      setPublishedUrl(publicStatus==="live"?window.location.origin + "/site/" + row.slug:"");
      setActiveDraft({...draft, siteStatus: "published"});
      await loadSites();
      setScreen("sites");
      setNotice(publicStatus==="held"?"Your saved website still needs policy review. No additional payment was made.":publicStatus!=="live"?PUBLICATION_CHECK_MESSAGE:activeEntitlement(verified)
        ? "Website published. Existing access ends at " + formatBillingDate(verified.expiresAt) + ". No additional payment was made."
        : "Publication confirmed. Check Billing for the server-confirmed access period before paying again.");
    } catch (reason) {
      setError(reason?.message || "Publication could not be confirmed. Check My Websites before retrying.");
      setEntitlementRefresh(value => value + 1);
    } finally {
      trialPublishLock.current = false;
      setTrialActivationBusy(false);
    }
  };

  const cancelUnclaimedTestOrder = async () => {
    if (!SITE_TEST_PAYMENT_LANE_ENABLED || checkoutBusy || blockedPlanOrder?.order_status !== "pending") return;
    setCheckoutBusy(true);
    setError("");
    try {
      const { data, error } = await supabase.rpc("cancel_my_unclaimed_test_order", {
        p_order_id: blockedPlanOrder.transaction_id,
        p_project_id: activeDraft.projectId,
      });
      if (error) throw error;
      if (data === true) {
        try { window.localStorage.removeItem("bringmyweb:publishing-order:" + activeDraft.projectId + ":" + blockedPlanOrder.plan_id); } catch { /* Storage is optional. */ }
        setNotice("The old order was closed before reaching Razorpay. Choose your publishing plan.");
      } else {
        setNotice("The order status changed. Check its current status before choosing a plan.");
      }
    } catch {
      setError("Order cancellation could not be confirmed. Check its status before trying again.");
    } finally {
      await loadTestPaymentTransactions();
      setCheckoutBusy(false);
    }
  };

  const switchCreatedTestOrder = (plan) => {
    if (!SITE_TEST_PAYMENT_REPLACEMENT_ENABLED || checkoutBusy || testPaymentLoading ||
        !activeDraft?.projectId || blockedPlanOrder?.order_status !== "created" || plan.id === blockedPlanOrder.plan_id ||
        websiteActionLock.current) return;
    setWebsiteAction({ kind: "plan-switch", plan, projectId: activeDraft.projectId, orderId: blockedPlanOrder.transaction_id });
  };

  const applyPlanSwitch = async (action) => {
    const plan = action.plan;
    if (!SITE_TEST_PAYMENT_REPLACEMENT_ENABLED || checkoutBusy || testPaymentLoading ||
        !testHistoryReady || activeDraft?.projectId !== action.projectId ||
        blockedPlanOrder?.transaction_id !== action.orderId ||
        blockedPlanOrder?.order_status !== "created" || plan.id === blockedPlanOrder.plan_id) {
      setError("The order status changed. Check the current order before switching plans.");
      return;
    }
    const projectId = activeDraft.projectId;
    const clientRequestId = crypto.randomUUID();
    setCheckoutBusy(true);
    setError("");
    try {
      if (!await reviewPublishingPolicies(activeDraft)) return;
      const { data, error } = await supabase.rpc("replace_my_test_checkout", {
        p_project_id: projectId, p_old_order_id: blockedPlanOrder.transaction_id,
        p_plan_id: plan.id, p_client_request_id: clientRequestId,
      });
      if (error || !data) throw new Error();
      try { window.localStorage.setItem("bringmyweb:publishing-order:" + projectId + ":" + plan.id, clientRequestId); } catch { /* Server retains the active order. */ }
      setNotice("Plan changed. Continue the new order below to open checkout.");
    } catch {
      setError("The switch could not be confirmed. Check the current order before paying.");
    } finally {
      await loadTestPaymentTransactions();
      setCheckoutBusy(false);
    }
  };

  const startPaidCheckout = async (plan) => {
    const productionCheckout = IS_PRODUCTION_DEPLOYMENT && SITE_PRODUCTION_PAYMENT_LANE_ENABLED;
    const testCheckout = !IS_PRODUCTION_DEPLOYMENT && SITE_TEST_PAYMENT_LANE_ENABLED;
    if (!activeDraft?.projectId || checkoutBusy || testPaymentLoading || Boolean(testPaymentError) || (!productionCheckout && !testCheckout)) return;
    const pendingForActiveSite = productionPublicationPending?.projectId === activeDraft.projectId && productionPublicationPending?.draftId === activeDraft.draftId;
    if (productionCheckout && (!productionBillingChecked || billingLoading || pendingForActiveSite || !statusChecked)) return;
    if (trialPublishLock.current || upgradeBusy || upgradePendingOrder) return;
    if (testCheckout && (!testHistoryReady || !renewalChecksReady || (SITE_TEST_RENEWAL_READY && currentPaidAccess))) return;
    if (testCheckout && blockedPlanOrder && (blockedPlanOrder.plan_id !== plan.id || !["pending", "created"].includes(blockedPlanOrder.order_status))) return;
    if (productionCheckout && currentPaidAccess) {
      setProductionPublicationPending({ projectId: activeDraft.projectId, draftId: activeDraft.draftId, revision: activeDraft.revision });
      setNotice("This website already has paid publishing access. Continue publishing the saved draft; no new payment is needed.");
      return;
    }
    setCheckoutBusy(true);
    setError("");
    setNotice("");
    // Keep any known existing-order recovery state visible while this request
    // runs; a retry/resume must not erase the only route back to that order.
    try {
      const requestStorageKey = "bringmyweb:publishing-order:" + activeDraft.projectId + ":" + plan.id;
      // A pending order may still need its first provider claim. Review before new or pending checkout; already-issued orders remain recoverable.
      if ((!blockedPlanOrder || blockedPlanOrder.order_status === "pending") && !await reviewPublishingPolicies(activeDraft)) return;
      let clientRequestId = "";
      try {
        clientRequestId = window.localStorage.getItem(requestStorageKey) || "";
        if (!clientRequestId) {
          clientRequestId = crypto.randomUUID();
          window.localStorage.setItem(requestStorageKey, clientRequestId);
        }
      } catch {
        clientRequestId = crypto.randomUUID();
      }
      const createFunction = productionCheckout ? "create-site-live-publishing-order" : "create-site-test-payment-order";
      const { data: order, error: orderError } = await supabase.functions.invoke(createFunction, {
        body: { projectId: activeDraft.projectId, planId: plan.id, clientRequestId },
      });
      if (orderError) {
        let code = "";
        try { code = (await orderError.context?.json())?.error || ""; } catch { /* use the safe fallback below */ }
        if (productionCheckout && code === "publishing_checkout_not_approved") throw new Error("Production checkout is not released yet. No payment was attempted.");
        if (productionCheckout && ["payment_order_reconciliation_pending", "payment_order_request_already_claimed"].includes(code)) {
          const pendingOrder = { projectId: activeDraft.projectId, draftId: activeDraft.draftId, revision: activeDraft.revision, clientRequestId, planId: plan.id, phase: "verification" };
          setProductionPublicationPending(pendingOrder);
          try { window.localStorage.setItem("bringmyweb:production-payment-pending:" + activeDraft.projectId, JSON.stringify(pendingOrder)); } catch { /* best-effort recovery marker */ }
          setNotice("Your existing Production order is being checked. Do not pay again; use Check payment status to recover the same order.");
          setScreen("publish-plans");
          return;
        }
        if (productionCheckout && code === "payment_order_not_retryable") {
          // A closed order cannot reopen checkout. It may already have been paid;
          // do not describe a terminal state as proof that no payment was taken.
          // Uncertain provider responses keep their original intent and recovery marker.
          try { window.localStorage.removeItem(requestStorageKey); } catch { /* a fresh key is generated if storage is unavailable */ }
          setEntitlementRefresh(value => value + 1);
          await loadBillingStatuses();
          throw new Error("The previous Production order cannot reopen checkout. Review its payment status in Billing before attempting another payment.");
        }
        if (testCheckout && code === "test_payment_order_not_retryable") {
          try { window.localStorage.removeItem(requestStorageKey); } catch { /* Storage is optional. */ }
          await loadTestPaymentTransactions();
          throw new Error("This order can no longer open checkout. Review your current payment status before choosing a plan.");
        }
        if (code === "test_payment_lane_not_enabled") throw new Error("Test Mode checkout is not enabled in this Preview. No order or payment was created.");
        if (code === "account_unavailable") throw new Error("This account is temporarily unavailable for new checkout. Resolve the account restriction before trying again.");
        if (code === "site_not_available") throw new Error("This website is not eligible for Test Mode checkout. It must be your own website and use a registered template.");
        if (code === "razorpay_test_mode_required" || code === "razorpay_test_credentials_required") throw new Error("Razorpay Test Mode is not configured in Testing001. No payment was attempted.");
        if (code === "test_payment_checkout_not_configured" || code === "test_payment_verification_not_configured") throw new Error("Razorpay Test Mode credentials or the Testing001 server configuration are missing. Ask the authorized adult account holder to configure them privately.");
        if (code === "test_payment_order_reconciliation_pending") {
          await loadTestPaymentTransactions();
          throw new Error("The previous Test Mode order has an uncertain provider result. It must be reconciled before another checkout can be created.");
        }
        if (code === "test_payment_paid_order_reconciliation_required") throw new Error("This website already has a paid Test Mode order awaiting provider reconciliation and publication repair. Do not make another payment; the existing order must be safely reconciled first.");
        if (code === "test_payment_order_plan_change_blocked") {
          let existingOrder = null;
          try {
            const { data: history } = await supabase.rpc("get_my_site_test_payment_transactions", {
              p_project_id: activeDraft.projectId,
            });
            const pending = (Array.isArray(history) ? history : []).find((item) =>
              ["pending", "requesting", "provider_unknown", "created"].includes(item.order_status) &&
              item.plan_id !== plan.id
            );
            if (pending) {
              const existingPlan = PUBLISHING_PLANS.find((entry) => entry.id === pending.plan_id);
              existingOrder = {
                ...pending,
                plan: existingPlan || null,
              };
              if (latestHistoryScope.current === activeHistoryScope) {
                setBlockedPlanOrder(existingOrder);
                setTestPaymentTransactions(Array.isArray(history) ? history : []);
                setTestHistoryScope(activeHistoryScope);
              }
            }
          } catch { /* retain the safe generic explanation if history cannot be loaded */ }
          const detail = existingOrder
            ? " This website already has an unpaid ₹" + (Number(existingOrder.amount_minor || 0) / 100).toLocaleString("en-IN") +
              " order for " + (existingOrder.plan?.label || existingOrder.plan_id) + "."
            : "";
          throw new Error("A different Test Mode order is already open for this website." + detail +
            " Continue that existing order first. This lock prevents two payable Razorpay orders for one website. No new order or payment was created.");
        }
        if (code === "test_payment_site_has_billing_or_publication_history" || code === "test_payment_site_has_unreconciled_billing_history") throw new Error("The server could not verify eligibility for another payment. Check Billing or contact support before paying.");
        if (code === "test_payment_upgrade_reconciliation_required") throw new Error("An upgrade order needs reconciliation. Resume or check that existing order before paying.");
        if (productionCheckout) throw new Error("Production checkout could not prepare a verified Razorpay Live Mode order. " + (code || orderError.message || "Please try again later."));
        throw new Error("The Preview could not prepare a verified Razorpay Test Mode order. " + (code || orderError.message || "Please try again later."));
      }
      const expectedPaymentMode = productionCheckout ? "live" : "test";
      const expectedKeyPrefix = productionCheckout ? "rzp_live_" : "rzp_test_";
      if (!order || order.mode !== expectedPaymentMode || typeof order.keyId !== "string" || !order.keyId.startsWith(expectedKeyPrefix) || !order.orderId || !order.orderRecordId || !Number.isSafeInteger(order.amount) || order.amount !== plan.amountPaise || order.currency !== "INR") {
        throw new Error("The server returned an invalid or wrong-mode checkout order. Checkout was stopped for safety.");
      }
      if (productionCheckout) {
        const recoveryMarker = { projectId: activeDraft.projectId, draftId: activeDraft.draftId, revision: activeDraft.revision, orderRecordId: order.orderRecordId, planId: plan.id, phase: "created" };
        try { window.localStorage.setItem("bringmyweb:production-payment-pending:" + activeDraft.projectId, JSON.stringify(recoveryMarker)); } catch { /* recovery remains best-effort if storage is unavailable */ }
      }
      const Razorpay = await loadRazorpayCheckout();
      const checkout = new Razorpay({
        key: order.keyId,
        amount: order.amount,
        currency: order.currency,
        name: "Bring My Web",
        description: plan.label + " website publishing" + (productionCheckout ? "" : " (Test Mode)"),
        order_id: order.orderId,
        prefill: { email: user.email || "" },
        notes: { publishing_plan_id: plan.id },
        theme: { color: "#6D5CE8" },
        modal: {
          ondismiss: () => {
            // A checkout attempt is not a purchased plan. Keep the current
            // entitlement untouched and return control to the plan screen.
            revealCheckoutRecovery.current = true;
            setCheckoutBusy(false);
            setError("");
            if (productionCheckout) {
              const pendingOrder = { projectId: activeDraft.projectId, draftId: activeDraft.draftId, revision: activeDraft.revision, orderRecordId: order.orderRecordId, planId: plan.id, phase: "created" };
              setProductionPublicationPending(pendingOrder);
              try { window.localStorage.setItem("bringmyweb:production-payment-pending:" + activeDraft.projectId, JSON.stringify(pendingOrder)); } catch { /* best-effort recovery marker */ }
              setNotice("Checkout closed. No payment was confirmed. Your existing order is saved; check its status or resume the same order. Do not create another payment.");
            } else {
              setNotice("Checkout closed. No new plan was activated. Your existing website access is unchanged.");
            }
            setScreen("publish-plans");
            if (!productionCheckout) void loadTestPaymentTransactions();
          },
        },
        handler: async (payment) => {
          try {
            const verifyFunction = productionCheckout ? "verify-site-live-publishing-payment" : "verify-site-test-payment";
            const { data: verification, error: verificationError } = await supabase.functions.invoke(verifyFunction, {
              body: {
                orderRecordId: order.orderRecordId,
                paymentId: payment?.razorpay_payment_id,
                signature: payment?.razorpay_signature,
              },
            });

            if (productionCheckout) {
              if (!verificationError && verification?.payment === "captured_publication_pending" && verification?.evidenceRecorded === true) {
                const pendingPayment = { projectId: activeDraft.projectId, draftId: activeDraft.draftId, revision: activeDraft.revision, orderRecordId: order.orderRecordId, planId: plan.id, phase: "fulfillment" };
                setProductionPublicationPending(pendingPayment);
                try { window.localStorage.setItem("bringmyweb:production-payment-pending:" + activeDraft.projectId, JSON.stringify(pendingPayment)); } catch { /* best-effort recovery marker */ }
                setNotice("Payment capture is confirmed and safely recorded. Server fulfillment is pending. Do not pay again; use Check payment status to retry verification.");
                setScreen("publish-plans");
                return;
              }
              if (verificationError || verification?.ok !== true) {
                const pendingPayment = { projectId: activeDraft.projectId, draftId: activeDraft.draftId, revision: activeDraft.revision, orderRecordId: order.orderRecordId, planId: plan.id, phase: "verification" };
                setProductionPublicationPending(pendingPayment);
                try { window.localStorage.setItem("bringmyweb:production-payment-pending:" + activeDraft.projectId, JSON.stringify(pendingPayment)); } catch { /* best-effort recovery marker */ }
                setNotice("Payment is not yet confirmed. Do not pay again; use Check payment status to safely re-verify the existing payment.");
                setScreen("publish-plans");
                return;
              }
              const { data: publicationRows, error: publicationError } = await supabase.rpc("publish_site_version", {
                p_site_draft_id: activeDraft.draftId,
                p_expected_revision: activeDraft.revision,
              });
              const publication = Array.isArray(publicationRows) ? publicationRows[0] : publicationRows;
              if (publicationError || !publication?.project_id || publication.project_id !== activeDraft.projectId || typeof publication.slug !== "string") {
                const pendingPublication = { projectId: activeDraft.projectId, draftId: activeDraft.draftId, revision: activeDraft.revision, orderRecordId: order.orderRecordId, planId: plan.id, phase: "publish" };
                setProductionPublicationPending(pendingPublication);
                try { window.localStorage.setItem("bringmyweb:production-payment-pending:" + activeDraft.projectId, JSON.stringify(pendingPublication)); } catch { /* best-effort recovery marker */ }
                setNotice("Payment was verified, but publishing is still pending. Your payment evidence is preserved. Do not pay again; use Retry publishing below.");
                setScreen("publish-plans");
                return;
              }
              setProductionPublicationPending(null);
              try { window.localStorage.removeItem("bringmyweb:production-payment-pending:" + activeDraft.projectId); } catch { /* best-effort pending marker cleanup */ }
              try { window.localStorage.removeItem(requestStorageKey); } catch { /* best-effort request cleanup */ }
              await loadSites();
              setPublishedUrl(window.location.origin + "/site/" + publication.slug);
              setActiveDraft({ ...activeDraft, siteStatus: "published" });
              setNotice("Payment verified. Your website is now published. Open it from My Sites.");
              setScreen("sites");
              return;
            }

            let confirmed = verification;
            if (verificationError || verification?.ok !== true || verification?.published !== true) {
              // The callback can arrive after capture while the first finalizer
              // request is temporarily unavailable. Re-fetch the exact order
              // and captured payment from Razorpay before retrying finalization.
              const { data: reconciled, error: reconciliationError } = await supabase.functions.invoke(
                "reconcile-site-test-payment-order",
                { body: { orderId: order.orderRecordId } },
              );
              if (!reconciliationError && reconciled?.payment === "verified" && reconciled?.published === true) {
                confirmed = reconciled;
              } else if (!reconciliationError && reconciled?.payment === "captured_publication_pending") {
                setNotice("Payment received — publication pending. Your paid order is safe. We are retrying publication; do not pay again.");
                setTestPaymentError("");
                setScreen("test-payments");
                void loadTestPaymentTransactions();
                return;
              } else {
                const pendingMessage = !reconciliationError && reconciled?.payment === "not_paid"
                  ? "Razorpay confirms this order is not paid. No plan was activated; your existing access is unchanged."
                  : "We are still confirming the payment with Razorpay. No plan has been activated yet. Do not pay again; check transaction status.";
                setNotice(pendingMessage);
                setScreen("test-payments");
                void loadTestPaymentTransactions();
                return;
              }
            }

            if (confirmed?.published !== true || typeof confirmed?.slug !== "string") {
              setNotice("Payment received — publication pending. Your paid order is safe. Do not pay again; use transaction status to retry publication.");
              setScreen("test-payments");
              void loadTestPaymentTransactions();
              return;
            }
            // Only a confirmed Test publication retires this purchase idempotency key.
            try { window.localStorage.removeItem(requestStorageKey); } catch { /* Server keeps the receipt. */ }
            setEntitlementRefresh(value => value + 1);
            await loadSites();
            const publicStatus=LEGAL_ACCEPTANCE_PREVIEW?await readPublicationStatus(supabase,activeDraft.projectId):"live";
            setPublishedUrl(publicStatus==="live"?window.location.origin + "/site/" + confirmed.slug:"");
            setNotice(publicStatus==="held"?POLICY_HOLD_MESSAGE:publicStatus!=="live"?PUBLICATION_CHECK_MESSAGE:"Payment verified successfully. Your website is now published. Open it from My Sites.");
            setScreen("sites");
          } catch (reason) {
            if (productionCheckout) {
              const pendingPayment = { projectId: activeDraft.projectId, draftId: activeDraft.draftId, revision: activeDraft.revision, orderRecordId: order.orderRecordId, planId: plan.id, phase: "verification" };
              setProductionPublicationPending(pendingPayment);
              try { window.localStorage.setItem("bringmyweb:production-payment-pending:" + activeDraft.projectId, JSON.stringify(pendingPayment)); } catch { /* best-effort recovery marker */ }
              setNotice("Payment status needs confirmation. Your existing order is preserved. Do not pay again; use Check payment status to re-verify.");
              setError(reason?.message || "Payment verification is temporarily unavailable.");
              setScreen("publish-plans");
            } else {
              setNotice("Payment status needs confirmation. Your website remains usable and no new plan is activated until server verification completes. Do not pay again; open Test Mode transactions to reconcile this order.");
              setTestPaymentError(reason?.message || "Payment verification is temporarily unavailable.");
              setScreen("test-payments");
              void loadTestPaymentTransactions();
            }
          } finally {
            setCheckoutBusy(false);
          }
        },
      });
      checkout.on("payment.failed", (event) => {
        setCheckoutBusy(false);
        setError(event?.error?.description || (productionCheckout
          ? "Razorpay Live Mode payment did not complete. No publishing access was activated; your existing website access is unchanged."
          : "Razorpay Test Mode payment did not complete. Your existing website access is unchanged."));
        setNotice("");
        setScreen("publish-plans");
        // Test Mode has an owner-visible transaction ledger; Production order recovery is server-only.
        if (!productionCheckout) void loadTestPaymentTransactions();
      });
      checkout.open();
    } catch (reason) {
      setCheckoutBusy(false);
      setError(reason.message || (productionCheckout ? "Production Live Mode checkout could not be started." : "Razorpay Test Mode checkout could not be started."));
      // The Edge Function may have created a provider order even if the
      // browser lost its response or failed to load the Checkout SDK. Refresh
      // owner-scoped history so the customer can resume/reconcile that order.
      if (!productionCheckout) void loadTestPaymentTransactions();
    }
  };

  const rememberUpgradeOrder = (entry) => {
    const pending = { ...(upgradePendingOrder || {}), ...entry, projectId: activeDraft?.projectId };
    setUpgradePendingOrder(pending);
    if (pending.projectId && pending.orderRecordId) {
      try { window.localStorage.setItem("bringmyweb:upgrade-pending:" + pending.projectId, JSON.stringify(pending)); }
      catch { /* server-side order remains recoverable through its request id */ }
    }
  };

  const clearUpgradeOrder = () => {
    const pending = upgradePendingOrder;
    setUpgradePendingOrder(null);
    if (activeDraft?.projectId) {
      try {
        window.localStorage.removeItem("bringmyweb:upgrade-pending:" + activeDraft.projectId);
        if (pending?.planId) window.localStorage.removeItem("bringmyweb:upgrade-order:" + activeDraft.projectId + ":" + pending.planId);
      } catch { /* best-effort local recovery cleanup */ }
    }
  };

  const reconcileUpgradePayment = async (orderRecordId) => {
    if (!orderRecordId) return false;
    const liveUpgrade = IS_PRODUCTION_DEPLOYMENT && SITE_PRODUCTION_PAYMENT_LANE_ENABLED;
    const { data, error: reconcileError } = await supabase.functions.invoke(
      liveUpgrade ? "reconcile-site-live-payment-upgrade-order" : "reconcile-site-test-payment-upgrade-order",
      { body: { orderRecordId } },
    );
    if (reconcileError) throw reconcileError;
    if (data?.payment === "captured" &&
        (data?.entitlement === "active" || data?.entitlement === "applied")) {
      clearUpgradeOrder();
      setNotice("Upgrade payment verified and applied. Your current publishing status and expiry have been refreshed below. Your website content and URL were not changed.");
      await loadBillingStatuses();
      return true;
    }
    rememberUpgradeOrder({ orderRecordId });
    setNotice(data?.payment === "not_paid_yet"
      ? "Razorpay confirms no payment attempt has been made yet. The same upgrade order remains available; no second order was created."
      : "The upgrade order is still being reconciled with Razorpay. Your existing publishing access remains unchanged. Do not pay again; retry this same order.");
    return false;
  };

  const startUpgradeCheckout = async (plan) => {
    const liveUpgrade = IS_PRODUCTION_DEPLOYMENT && SITE_PRODUCTION_PAYMENT_LANE_ENABLED;
    const testUpgrade = !IS_PRODUCTION_DEPLOYMENT && SITE_TEST_PAYMENT_UPGRADES_ENABLED;
    if ((!liveUpgrade && !testUpgrade) ||
        !activeDraft?.projectId || upgradeBusy || checkoutBusy || trialPublishLock.current || websiteActionLock.current) return;
    if (testUpgrade && SITE_TEST_RENEWAL_READY && (!renewalChecksReady || Boolean(blockedPlanOrder) || (!currentPaidAccess && !upgradePendingOrder))) return;
    setUpgradeBusy(true);
    setError("");
    setNotice("");
    try {
      let savedPending = upgradePendingOrder;
      if (!savedPending) {
        try {
          const raw = window.localStorage.getItem("bringmyweb:upgrade-pending:" + activeDraft.projectId);
          savedPending = raw ? JSON.parse(raw) : null;
        } catch { savedPending = null; }
      }
      if (savedPending?.orderRecordId && savedPending.planId && savedPending.planId !== plan.id) {
        await reconcileUpgradePayment(savedPending.orderRecordId);
        setNotice("A previous upgrade order is still open. Resume or reconcile that same order before choosing a different plan; the provider order may still be payable.");
        return;
      }
      if (savedPending?.orderRecordId && savedPending.planId === plan.id) {
        const alreadyCompleted = await reconcileUpgradePayment(savedPending.orderRecordId);
        if (alreadyCompleted) return;
      }
      // Reconcile existing orders first. Any subsequent attempt to open checkout must have current acceptance; dedicated reconciliation is never gated.
      if (!await reviewPublishingPolicies(activeDraft)) return;
      let quote = savedPending?.quote || null;
      if (!quote) {
        const { data: quoteRows, error: quoteError } = await supabase.rpc(
          liveUpgrade ? "get_site_live_payment_upgrade_quote" : "get_site_test_payment_upgrade_quote",
          { p_project_id: activeDraft.projectId, p_target_plan_id: plan.id },
        );
        if (quoteError) throw quoteError;
        quote = Array.isArray(quoteRows) ? quoteRows[0] : quoteRows;
      }
      const dueMinor = Number(quote?.amount_due_minor);
      const creditMinor = Number(quote?.unused_credit_minor);
      const sourceMinor = Number(quote?.source_amount_minor);
      if (!quote || quote.target_plan_id !== plan.id ||
          !Number.isSafeInteger(dueMinor) || dueMinor <= 0 ||
          !Number.isSafeInteger(creditMinor) || creditMinor < 0 ||
          !Number.isSafeInteger(sourceMinor) || sourceMinor <= 0) {
        throw new Error("The server could not prepare a valid upgrade quote. Your current publishing access is unchanged.");
      }
      const money = (minor) => new Intl.NumberFormat("en-IN", {
        style: "currency", currency: "INR", minimumFractionDigits: 2,
      }).format(minor / 100);
      const sourcePlan = PUBLISHING_PLANS.find((item) => item.id === quote.source_plan_id);
      const approved = await requestPaymentConsent("Confirm your upgrade",
        "Upgrade " + (sourcePlan?.label || quote.source_plan_id) + " to " + plan.label + "?\n\n" +
        "Unused-time credit: " + money(creditMinor) + "\n" +
        "New plan price: " + money(Number(quote.target_amount_minor)) + "\n" +
        "You pay now: " + money(dueMinor) + "\n\n" +
        "The new full " + quote.target_duration_days + "-day period starts only after payment is verified. Your website content is unchanged."
      );
      if (!approved) return;

      const storageKey = "bringmyweb:upgrade-order:" + activeDraft.projectId + ":" + plan.id;
      let clientRequestId = savedPending?.clientRequestId || "";
      try {
        clientRequestId = window.localStorage.getItem(storageKey) || "";
        if (!clientRequestId) {
          clientRequestId = crypto.randomUUID();
          window.localStorage.setItem(storageKey, clientRequestId);
        }
      } catch { clientRequestId = crypto.randomUUID(); }

      const requestBody = {
        projectId: activeDraft.projectId,
        planId: plan.id,
        clientRequestId,
      };
      const { data: order, error: orderError } = await supabase.functions.invoke(
        liveUpgrade ? "create-site-live-payment-upgrade-order" : "create-site-test-payment-upgrade-order",
        { body: requestBody },
      );
      if (orderError) {
        let errorPayload = {};
        try { errorPayload = await orderError.context?.json() || {}; } catch { /* retain the idempotency key */ }
        if ((errorPayload.error === (liveUpgrade ? "live_payment_upgrade_order_not_retryable" : "test_payment_upgrade_order_not_retryable")) && errorPayload.terminal === true) {
          try { window.localStorage.removeItem(storageKey); } catch { /* a fresh key is generated if storage is unavailable */ }
          throw new Error("Razorpay definitively rejected this upgrade order before creating a payable order. You can safely choose a plan and try again.");
        }
        const providerOrderRecordId = errorPayload.orderRecordId || "";
        if (providerOrderRecordId) {
          rememberUpgradeOrder({ orderRecordId: providerOrderRecordId, planId: plan.id, clientRequestId, quote });
          setNotice("Razorpay order creation needs reconciliation. The original upgrade request is preserved; do not start another payment.");
          return;
        }
        throw new Error("The upgrade checkout could not be confirmed. Your existing access remains active; retry the same request later.");
      }
      if (order?.status === "paid" && order?.orderRecordId) {
        await reconcileUpgradePayment(order.orderRecordId);
        return;
      }
      if (order?.status === "provider_unknown" && order?.orderRecordId) {
        rememberUpgradeOrder({ orderRecordId: order.orderRecordId, planId: plan.id, clientRequestId, quote });
        setNotice("Razorpay order creation timed out. We saved the same upgrade request and will reconcile it before allowing another checkout.");
        return;
      }
      const expectedUpgradeMode = liveUpgrade ? "live" : "test";
      const expectedUpgradeKeyPrefix = liveUpgrade ? "rzp_live_" : "rzp_test_";
      if (!order || order.mode !== expectedUpgradeMode || order.upgrade !== true ||
          typeof order.keyId !== "string" || !order.keyId.startsWith(expectedUpgradeKeyPrefix) ||
          !order.orderId || !order.orderRecordId ||
          !Number.isSafeInteger(order.amount) || order.amount <= 0 ||
          order.amount > Number(quote.target_amount_minor) ||
          order.currency !== "INR") {
        throw new Error("The server returned an invalid upgrade checkout order. Checkout was stopped for safety.");
      }

      if (order.amount !== dueMinor) {
        const creditInThisOrder = Number(quote.target_amount_minor) - order.amount;
        if (!Number.isSafeInteger(creditInThisOrder) || creditInThisOrder < 0) {
          throw new Error("The server-created upgrade amount could not be reconciled with the selected plan. Checkout was stopped for safety.");
        }
        const money = (minor) => new Intl.NumberFormat("en-IN", {
          style: "currency", currency: "INR", minimumFractionDigits: 2,
        }).format(minor / 100);
        const approveLockedAmount = await requestPaymentConsent("Confirm updated payment amount",
          "The unused-time credit changed while the secure order was being prepared.\n\n" +
          "Credit locked into this order: " + money(creditInThisOrder) + "\n" +
          "New plan price: " + money(Number(quote.target_amount_minor)) + "\n" +
          "Exact amount in the existing Razorpay order: " + money(order.amount) + "\n\n" +
          "The full " + quote.target_duration_days + "-day period starts only after successful payment verification. Continue with this exact amount?"
        );
        if (!approveLockedAmount) {
          rememberUpgradeOrder({
            orderRecordId: order.orderRecordId,
            planId: plan.id,
            clientRequestId,
            quote,
            amountMinor: order.amount,
          });
          setNotice("The existing upgrade order is saved but checkout was not opened. No payment was taken. Review and resume this same order when ready; do not create another order.");
          return;
        }
        quote = { ...quote, unused_credit_minor: creditInThisOrder, amount_due_minor: order.amount };
      }

      rememberUpgradeOrder({ orderRecordId: order.orderRecordId, planId: plan.id, clientRequestId, quote, amountMinor: order.amount });
      const Razorpay = await loadRazorpayCheckout();
      const completeUpgrade = async (payment) => {
        const { data: verified, error: verifyError } = await supabase.functions.invoke(
          liveUpgrade ? "verify-site-live-payment-upgrade" : "verify-site-test-payment-upgrade",
          {
            body: {
              orderRecordId: order.orderRecordId,
              paymentId: payment?.razorpay_payment_id,
              signature: payment?.razorpay_signature,
            },
          },
        );
        if (!verifyError && verified?.payment === "captured" && verified?.entitlement === "active") {
          clearUpgradeOrder();
          try { window.localStorage.removeItem(storageKey); } catch { /* best effort */ }
          setNotice("Upgrade payment verified. Your " + plan.label + " publishing access is active; your website content and URL are unchanged.");
          await loadBillingStatuses();
          return;
        }
        await reconcileUpgradePayment(order.orderRecordId);
      };

      const checkout = new Razorpay({
        key: order.keyId,
        amount: order.amount,
        currency: order.currency,
        name: "Bring My Web",
        description: plan.label + " publishing plan upgrade" + (liveUpgrade ? "" : " (Test Mode)"),
        order_id: order.orderId,
        prefill: { email: user.email || "" },
        notes: { publishing_plan_id: plan.id, order_kind: "site_entitlement_upgrade" },
        theme: { color: "#6D5CE8" },
        modal: {
          ondismiss: async () => {
            setCheckoutBusy(false);
            setUpgradeBusy(false);
            try {
              await reconcileUpgradePayment(order.orderRecordId);
            } catch {
              rememberUpgradeOrder({ orderRecordId: order.orderRecordId, planId: plan.id, clientRequestId, quote });
              setNotice("Checkout closed. We could not confirm the provider state yet. Your existing plan remains active; do not pay again.");
            }
          },
        },
        handler: async (payment) => {
          try { await completeUpgrade(payment); }
          catch {
            rememberUpgradeOrder({ orderRecordId: order.orderRecordId, planId: plan.id, clientRequestId, quote });
            setNotice("Payment confirmation is pending. Your existing access remains active until the server verifies the upgrade. Do not pay again.");
          } finally {
            setCheckoutBusy(false);
            setUpgradeBusy(false);
          }
        },
      });
      checkout.on("payment.failed", async () => {
        try { await reconcileUpgradePayment(order.orderRecordId); }
        catch {
          rememberUpgradeOrder({ orderRecordId: order.orderRecordId, planId: plan.id, clientRequestId, quote });
          setNotice("Payment failure is not yet confirmed by Razorpay. The original order is preserved; do not pay again.");
        } finally {
          setCheckoutBusy(false);
          setUpgradeBusy(false);
        }
      });
      setCheckoutBusy(true);
      checkout.open();
    } catch (reason) {
      setError(reason?.message || "The publishing plan upgrade could not be started.");
      setCheckoutBusy(false);
    } finally {
      setUpgradeBusy(false);
    }
  };

  const retryProductionPublication = async () => {
    if (!IS_PRODUCTION_DEPLOYMENT || !activeDraft?.projectId || !activeDraft?.draftId || busy) return;
    const pendingMatches = productionPublicationPending?.projectId === activeDraft.projectId && productionPublicationPending?.draftId === activeDraft.draftId;
    const pending = pendingMatches ? productionPublicationPending : null;
    const hasPaidAccess = currentPaidAccess;
    if (!pending && !hasPaidAccess) return;
    setBusy(true);
    setError("");
    try {
      if (pending && ["created", "verification", "fulfillment"].includes(pending.phase)) {
        if (!pending.orderRecordId && !(pending.projectId && pending.clientRequestId)) {
          throw new Error("The saved order reference is missing. Do not pay again; support must locate the existing order.");
        }
        const recoveryBody = pending.orderRecordId
          ? { orderRecordId: pending.orderRecordId }
          : { projectId: pending.projectId, clientRequestId: pending.clientRequestId };
        const { data: recovery, error: recoveryError } = await supabase.functions.invoke(IS_PRODUCTION_DEPLOYMENT ? "reconcile-my-site-live-publishing-order" : "reconcile-my-site-publishing-order", {
          body: recoveryBody,
        });
        if (recoveryError?.context?.status === 409) {
          let result;
          try { result = await recoveryError.context.json(); } catch { /* Keep uncertain orders recoverable. */ }
          if (result?.error === "publishing_order_failed" && result.payment === "not_paid") {
            setProductionPublicationPending(null);
            try {
              window.localStorage.removeItem("bringmyweb:production-payment-pending:" + pending.projectId);
              if (pending.planId) window.localStorage.removeItem("bringmyweb:publishing-order:" + pending.projectId + ":" + pending.planId);
            } catch { /* Recovery can be repeated if storage is unavailable. */ }
            setNotice("The previous order failed before checkout completed. Choose a plan to try again.");
            return;
          }
        }
        if (!recoveryError && recovery?.payment === "order_creation_pending" && recovery?.resumable === true) {
          // The local order is still pending and no Razorpay request was claimed.
          // Keep the original clientRequestId in localStorage so the next plan
          // action resumes this exact order instead of creating a duplicate.
          setProductionPublicationPending(null);
          try { window.localStorage.removeItem("bringmyweb:production-payment-pending:" + activeDraft.projectId); } catch { /* best-effort pending marker cleanup */ }
          setNotice("Your saved order has not reached Razorpay yet. Choose its plan again to resume this same order; no duplicate order or payment will be created.");
          return;
        }
        if (!recoveryError && recovery?.payment === "awaiting_payment") {
          setProductionPublicationPending(null);
          try { window.localStorage.removeItem("bringmyweb:production-payment-pending:" + activeDraft.projectId); } catch { /* best-effort pending marker cleanup */ }
          setNotice("This same order is still unpaid. Choose its plan again to resume the existing Razorpay order; no second order will be created.");
          return;
        }
        if (recoveryError || recovery?.payment !== "verified") {
          const nextPhase = recovery?.payment === "captured_publication_pending" ? "fulfillment" : "verification";
          const nextPending = { ...pending, phase: nextPhase };
          setProductionPublicationPending(nextPending);
          try { window.localStorage.setItem("bringmyweb:production-payment-pending:" + activeDraft.projectId, JSON.stringify(nextPending)); } catch { /* best-effort recovery marker */ }
          const message = recovery?.payment === "manual_review"
            ? "Your existing payment needs a secure review. Do not pay again; support will review the same order."
            : recovery?.payment === "awaiting_payment"
              ? "The existing order has not been paid yet. You can check this same order again; do not create another payment."
              : recovery?.payment === "captured_publication_pending"
                ? "Payment capture is safely recorded. Server fulfillment is still pending. Do not pay again; check again later."
                : "Razorpay is still confirming your existing order. Do not pay again; check the same order again later.";
          setNotice(message);
          return;
        }
      }
      const { data, error: publishError } = await supabase.rpc("publish_site_version", {
        p_site_draft_id: pending?.draftId || activeDraft.draftId,
        p_expected_revision: pending?.revision ?? activeDraft.revision,
      });
      const row = Array.isArray(data) ? data[0] : data;
      if (publishError || !row?.project_id || row.project_id !== activeDraft.projectId || typeof row.slug !== "string") {
        const nextPending = { ...(pending || { projectId: activeDraft.projectId, draftId: activeDraft.draftId, revision: activeDraft.revision }), phase: "publish" };
        setProductionPublicationPending(nextPending);
        try { window.localStorage.setItem("bringmyweb:production-payment-pending:" + activeDraft.projectId, JSON.stringify(nextPending)); } catch { /* best-effort recovery marker */ }
        throw publishError || new Error("The server has not confirmed publishing yet. Your payment evidence remains preserved; do not pay again.");
      }
      setProductionPublicationPending(null);
      try {
        window.localStorage.removeItem("bringmyweb:production-payment-pending:" + activeDraft.projectId);
        if (pending?.planId) window.localStorage.removeItem("bringmyweb:publishing-order:" + activeDraft.projectId + ":" + pending.planId);
      } catch { /* best-effort pending marker cleanup */ }
      await loadSites();
      setPublishedUrl(window.location.origin + "/site/" + row.slug);
      setActiveDraft({ ...activeDraft, siteStatus: "published" });
      setNotice("Your paid publishing access is confirmed. The website is now public.");
      setScreen("sites");
    } catch (reason) {
      setError(reason?.message || "Payment verification or publishing is still pending. Your payment remains recorded; do not pay again.");
    } finally {
      setBusy(false);
    }
  };

  const renameSite = (site) => {
    if (!busy && !websiteActionLock.current) setWebsiteAction({ kind: "rename", site });
  };

  const applyWebsiteRename = async (site, proposedName) => {
    if (typeof proposedName !== "string") return;
    const name = proposedName.trim();
    if (!name) { setError("Website name cannot be empty."); return; }
    if (name.length > 80) { setError("Website name must be 80 characters or fewer."); return; }
    if (name === site.name) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const { data, error: renameError } = await supabase.rpc("rename_site_project", {
        p_project_id: site.id,
        p_name: name,
      });
      if (renameError) throw renameError;
      const renamedProject = Array.isArray(data) ? data[0] : data;
      if (!renamedProject?.project_id) {
        throw new Error("The website could not be renamed. Check that you still own this website.");
      }
      setSites((current) => current.map((item) => item.id === site.id ? { ...item, name: renamedProject.name } : item));
      setNotice("Website renamed. Its public link and saved content are unchanged.");
    } catch (reason) { setError(reason.message || "Could not rename this website."); }
    finally { setBusy(false); }
  };

  const requestSiteDeletion = (site) => {
    if (LEGAL_ACCEPTANCE_PREVIEW && !busy && !loading && !websiteActionLock.current) setWebsiteAction({kind:"delete-draft",site});
  };
  const confirmDraftDeletion = async (site,status) => {
    if (!LEGAL_ACCEPTANCE_PREVIEW || busy || loading || websiteActionLock.current || websiteAction?.kind!=="delete-draft" || websiteAction.site.id!==site.id) throw new Error("Website selection changed. Reopen the deletion dialog.");
    websiteActionLock.current=true;setBusy(true);setError("");setNotice("");
    try {
      await deleteUnusedDraft(supabase,site.id,status);
      const draftId=siteDraftIndex[site.id]?.id;
      if(draftId)clearBioRecovery(bioTabStorage(),bioRecoveryScope(user.id,site.id,draftId));
      setSites(current=>current.filter(item=>item.id!==site.id));
      setActiveDraft(current=>current?.projectId===site.id?null:current);
      setWebsiteAction(null);
      await loadSites();
      setNotice("Your unpublished draft was deleted. No payment or publishing history was removed.");
    } finally {websiteActionLock.current=false;setBusy(false);}
  };

  const unpublish = (site) => {
    if (!busy && !websiteActionLock.current) setWebsiteAction({ kind: "unpublish", site });
  };

  const applyWebsiteUnpublish = async (site) => {
    setBusy(true); setError(""); setNotice("");
    try {
      const { data, error: unpublishError } = await supabase.rpc("unpublish_site", { p_project_id: site.id });
      if (unpublishError) throw unpublishError;
      if (data !== true) throw new Error("The server did not confirm that the website was unpublished.");
      await loadSites();
      setNotice("Your website is now private. Its public link is no longer active. Your saved content and original plan validity are unchanged.");
    } catch (reason) { setError(reason.message || "Could not unpublish this website."); }
    finally { setBusy(false); }
  };

  const confirmWebsiteAction = async (name) => {
    if (!websiteAction || busy || websiteActionLock.current) return;
    websiteActionLock.current = true;
    try {
      if (websiteAction.kind === "rename") await applyWebsiteRename(websiteAction.site, name);
      else if (websiteAction.kind === "unpublish") await applyWebsiteUnpublish(websiteAction.site);
      else if (websiteAction.kind === "plan-switch") await applyPlanSwitch(websiteAction);
    } finally {
      websiteActionLock.current = false;
      setWebsiteAction(null);
    }
  };

  const updatePassword = async (event) => {
    event.preventDefault();
    setProfileError(""); setProfileNotice("");
    if (profilePassword.length < 8) { setProfileError("Use at least 8 characters for your new password."); return; }
    if (profilePassword !== profilePasswordConfirm) { setProfileError("The passwords do not match."); return; }
    setProfileSaving(true);
    try {
      const { error: updateError } = await supabase.auth.updateUser({ password: profilePassword });
      if (updateError) throw updateError;
      setProfilePassword(""); setProfilePasswordConfirm("");
      setProfileNotice("Your password has been updated.");
    } catch (reason) {
      setProfileError(reason.message || "Could not update your password.");
    } finally { setProfileSaving(false); }
  };

  const deleteMyAccount = async (event) => {
    event.preventDefault();
    if (!SITE_ACCOUNT_DELETION_ENABLED || deletionLock.current || profileSaving || !user.email || deletionEmail.trim().toLowerCase() !== user.email.trim().toLowerCase() || deletionConfirmation !== "DELETE") return;
    deletionLock.current = true;
    setDeletionBusy(true);
    setDeletionMessage("");
    setDeletionPaymentBlocked(false);
    try {
      const {data,error: deletionError} = await supabase.functions.invoke("delete-account", {body:{email:deletionEmail.trim(),confirmation:"DELETE"}});
      if (deletionError) {
        let response = null;
        try { response = await deletionError.context?.json(); } catch { /* safe fallback */ }
        if (deletionError.context?.status === 409 && response?.code === "site_publishing_payment_pending") {
          setDeletionPaymentBlocked(true);
          setDeletionMessage("An existing payment needs resolution. No cleanup was started. Check Billing or contact support; do not pay again just to delete your account.");
        } else if (deletionError.context?.status === 401) {
          setDeletionMessage("For security, sign out and sign in again, then return here within ten minutes to confirm deletion.");
        } else if (deletionError.context?.status === 403) {
          setDeletionMessage("Self-service deletion is unavailable for this account. Contact support.");
        } else {
          setDeletionMessage("Deletion could not be confirmed. Refresh your account status before retrying or contact support.");
        }
        return;
      }
      if (data?.deleted !== true) throw new Error("deletion_unconfirmed");
      setDeletionEmail("");
      setDeletionConfirmation("");
      await onSignOut();
    } catch {
      setDeletionMessage("Deletion or sign-out could not be confirmed. Check account status before retrying; contact support if needed.");
    } finally {
      deletionLock.current = false;
      setDeletionBusy(false);
    }
  };

  const copyPublicLink = async (slug) => {
    const url = window.location.origin + "/site/" + slug;
    const fallbackCopy = () => {
      const field = document.createElement("textarea");
      field.value = url;
      field.setAttribute("readonly", "");
      field.style.position = "fixed";
      field.style.opacity = "0";
      document.body.appendChild(field);
      field.select();
      field.setSelectionRange(0, field.value.length);
      let copied = false;
      try { copied = document.execCommand("copy"); } catch { copied = false; }
      field.remove();
      return copied;
    };
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
        setNotice("Public link copied.");
        return true;
      }
      if (fallbackCopy()) { setNotice("Public link copied."); return true; }
      setNotice("Copy is unavailable here. Copy this link: " + url);
      return false;
    } catch {
      if (fallbackCopy()) { setNotice("Public link copied."); return true; }
      setNotice("Copy is unavailable here. Copy this link: " + url);
      return false;
    }
  };

  if (routeRestoring && !activeDraft && !inboxSite) return <StudioLoadingState title="Restoring your page" description="Reopening your website and saved work…" variant="rows" count={3}/>;

  // Finance V2 Preview owns the complete Publish route. Legacy components below
  // remain exclusively for non-V2 environments and historical recovery.
  if (screen === "publish-plans" && activeDraft && COMMERCIAL_PRICING_PREVIEW) return <StudioRefreshShell className="studio-billing-page studio-publish-choice-page" activeScreen="billing" breadcrumb="Publish" onNavigate={setScreen} onSignOut={onSignOut} actions={<StudioWorkspaceAccountMenu email={user.email} {...accountRefundProps} error={error} notice={notice} updatesOpen={workspaceUpdatesOpen} profileOpen={workspaceProfileOpen} onToggleUpdates={()=>{setWorkspaceUpdatesOpen(value=>!value);setWorkspaceProfileOpen(false);}} onToggleProfile={()=>{setWorkspaceProfileOpen(value=>!value);setWorkspaceUpdatesOpen(false);}} onOpenProfile={()=>{setWorkspaceProfileOpen(false);setScreen("profile");}} onSignOut={onSignOut}/>}>
    {paymentConsent && <PaymentConsentDialog key={paymentConsent.id} request={paymentConsent} onResolve={resolvePaymentConsent}/>}
    {legalReview && legalReview.scope===currentLegalScope && <PolicyAcceptanceDialog key={legalReview.scope+":"+legalReview.state.version} client={supabase} state={legalReview.state} onResolve={resolveLegalReview}/>}
    <section className="studio-dashboard" ref={checkoutPageRef} tabIndex={-1}>
      <div className="bmw-publish-return"><button type="button" className="studio-back" onClick={()=>setScreen("site-preview")}><ArrowLeft size={16}/> Back to website</button><button type="button" className="studio-secondary" disabled={checkoutBusy||trialActivationBusy||upgradeBusy} onClick={()=>setScreen("billing")}>Back to Billing</button></div>
      {error&&<p role="alert" className="studio-alert">{error}</p>}
      {ACCESS_PASS_UI && activeDraft?.draftId && <AccessPassPanel key={user.id+":"+activeDraft.draftId} client={supabase} projectId={activeDraft.projectId} draftId={activeDraft.draftId} disabled={checkoutBusy||trialActivationBusy||upgradeBusy||Boolean(upgradePendingOrder)||Boolean(blockedPlanOrder&&blockedPlanOrder.order_status!=="paid")} refreshKey={entitlementRefresh} onBusy={setTrialActivationBusy} onClaimed={()=>setEntitlementRefresh(v=>v+1)}/>}
      <FinancePublish key={user.id+":"+activeDraft.draftId} client={supabase} projectId={activeDraft.projectId} draftId={activeDraft.draftId} packageId={activeDraft.packageId} templateName={getSiteStudioTemplate(activeDraft.packageId)?.metadata.name} disabled={trialActivationBusy||upgradeBusy} trialAction={currentTrialAction||currentComplimentaryAction} activeAccess={currentPaidAccess||currentComplimentaryAction==="republish"} accessExpiresAt={trialEntitlement.expiresAt} entitlementStatus={trialEntitlement.status} entitlementType={trialEntitlement.type} onTrial={()=>void startTrialActivation()} onBilling={()=>setScreen("test-payments")} onAccountBilling={()=>{setFinanceRecoveryRequested(true);setScreen("billing");}} onMySites={()=>{setScreen("sites");void loadSites();}} loadCheckout={loadRazorpayCheckout} reviewPolicies={()=>reviewPublishingPolicies(activeDraft)} confirmPayment={requestPaymentConsent} onBusy={setCheckoutBusy} onVerified={async()=>{setEntitlementRefresh(v=>v+1);await loadSites();await loadTestPaymentTransactions();}}/>
    </section>
  </StudioRefreshShell>;

  if (screen === "publish-plans" && activeDraft) return <StudioRefreshShell className="studio-billing-page studio-publish-choice-page" activeScreen="billing" breadcrumb="Choose a publishing plan" onNavigate={(next) => { if (next === "sites") { setScreen("sites"); return; } setScreen(next); }} onSignOut={onSignOut} actions={<StudioWorkspaceAccountMenu email={user.email} {...accountRefundProps} error={error} notice={notice} updatesOpen={workspaceUpdatesOpen} profileOpen={workspaceProfileOpen} onToggleUpdates={()=>{setWorkspaceUpdatesOpen((value)=>!value);setWorkspaceProfileOpen(false);}} onToggleProfile={()=>{setWorkspaceProfileOpen((value)=>!value);setWorkspaceUpdatesOpen(false);}} onOpenProfile={()=>{setWorkspaceProfileOpen(false);setScreen("profile");}} onSignOut={onSignOut}/>}>
    {paymentConsent && <PaymentConsentDialog key={paymentConsent.id} request={paymentConsent} onResolve={resolvePaymentConsent}/>}
    {legalReview && legalReview.scope === currentLegalScope && <PolicyAcceptanceDialog key={legalReview.scope + ":" + legalReview.state.version} client={supabase} state={legalReview.state} onResolve={resolveLegalReview}/>}
    {websiteAction?.kind === "plan-switch" && <WebsiteActionDialog key={websiteAction.orderId + ":" + websiteAction.plan.id} action={websiteAction} busy={checkoutBusy} onCancel={()=>{if (!websiteActionLock.current) setWebsiteAction(null);}} onConfirm={confirmWebsiteAction}/>}
    <section className="studio-dashboard bmw-billing-layout" ref={checkoutPageRef} tabIndex={-1}>
      <button className="studio-back" type="button" onClick={() => setScreen("site-preview")}><ArrowLeft size={16}/> Back to website</button>
      <div className="bmw-checkout-recovery" ref={checkoutRecoveryRef} tabIndex={-1} aria-label="Payment recovery and next steps">
      {upgradePendingOrder && (
        <div className="bmw-billing-message" role="status">
          <strong>Upgrade order · Reconciliation pending</strong>
          <span>Your existing publishing plan remains active until Razorpay confirms the upgrade. Do not create another payment.</span>
          <button className="studio-primary" type="button"
            onClick={() => void reconcileUpgradePayment(upgradePendingOrder.orderRecordId)}
            disabled={upgradeBusy || checkoutBusy}>
            Check same upgrade order
          </button>
          {upgradePendingOrder.planId && PUBLISHING_PLANS.some((plan) => plan.id === upgradePendingOrder.planId) && (
            <button className="studio-secondary" type="button"
              onClick={() => void startUpgradeCheckout(PUBLISHING_PLANS.find((plan) => plan.id === upgradePendingOrder.planId))}
              disabled={upgradeBusy || checkoutBusy}>
              {upgradeBusy ? "Preparing existing checkout…" : "Resume same upgrade checkout"}
            </button>
          )}
        </div>
      )}
      {error && <div className="studio-alert" role="alert">{error}</div>}
      {billingError && IS_PRODUCTION_DEPLOYMENT && <div className="studio-alert" role="alert">We could not verify existing Production billing access. Checkout is disabled until this check succeeds.</div>}
      {IS_PRODUCTION_DEPLOYMENT && activeDraft && productionPublicationPending?.projectId === activeDraft.projectId && productionPublicationPending?.draftId === activeDraft.draftId && ["created", "verification", "fulfillment"].includes(productionPublicationPending.phase) && <div className="bmw-billing-message" role="status"><strong>Payment status · Confirmation pending</strong><span>Your existing payment is being checked with Razorpay and the secure server. Do not make another payment.</span><button className="studio-primary" type="button" onClick={() => void retryProductionPublication()} disabled={busy}>{busy ? "Checking payment…" : "Check payment status"}</button></div>}
      {IS_PRODUCTION_DEPLOYMENT && activeDraft && ((productionPublicationPending?.projectId === activeDraft.projectId && productionPublicationPending?.draftId === activeDraft.draftId && productionPublicationPending.phase === "publish") || (IS_PRODUCTION_DEPLOYMENT || SITE_TEST_RENEWAL_READY ? currentPaidAccess : billingByProject.get(activeDraft.projectId)?.billing_status === "active")) && <div className="bmw-billing-message" role="status"><strong>Paid publishing access · Continue publishing</strong><span>Your payment entitlement is active. Do not make another payment while publishing is being completed.</span><button className="studio-primary" type="button" onClick={() => void retryProductionPublication()} disabled={busy || billingLoading}>{busy ? "Retrying publish…" : billingLoading ? "Checking paid access…" : "Retry publishing"}</button></div>}
      {testPaymentError && <div className="studio-alert" role="alert">{testPaymentError}<button className="studio-secondary" type="button" onClick={() => void loadTestPaymentTransactions()} disabled={testPaymentLoading}>{testPaymentLoading ? "Checking…" : "Retry order check"}</button></div>}
      {blockedPlanOrder && !(COMMERCIAL_CHECKOUT_UI && ["commercial_test_90d","commercial_test_365d","commercial_test_flex","commercial_test_monthly"].includes(blockedPlanOrder.plan_id)) && <div className="bmw-billing-message" role="status" data-recovery-card="true">
        <strong>Continue or resolve your existing order</strong>
        <span>{blockedPlanOrder.plan?.label || blockedPlanOrder.plan_id || "Test Mode plan"} · Your website access is unchanged until payment is verified.</span>
        <span>₹{(Number(blockedPlanOrder.amount_minor || 0) / 100).toLocaleString("en-IN")} · {blockedPlanOrder.plan?.durationDays || "Plan duration unavailable"} days · {String(blockedPlanOrder.order_status).replaceAll("_", " ")}</span>
        <div className="bmw-checkout-recovery-actions">
        {["pending", "created"].includes(blockedPlanOrder.order_status) && <button className="studio-primary" type="button" onClick={() => {
          const existingPlan = PUBLISHING_PLANS.find((entry) => entry.id === blockedPlanOrder.plan_id);
          if (existingPlan) void startPaidCheckout(existingPlan);
        }} disabled={checkoutBusy}>{checkoutBusy ? "Preparing existing order…" : "Continue existing ₹" + (Number(blockedPlanOrder.amount_minor || 0) / 100).toLocaleString("en-IN") + " order"}</button>}
        {!COMMERCIAL_PRICING_PREVIEW && !COMMERCIAL_CHECKOUT_UI && SITE_TEST_PAYMENT_REPLACEMENT_ENABLED && blockedPlanOrder.order_status === "created" && PUBLISHING_PLANS.filter((plan) => plan.id !== blockedPlanOrder.plan_id).map((plan) =>
          <button key={plan.id} className="studio-secondary" type="button" disabled={checkoutBusy || testPaymentLoading}
            onClick={() => void switchCreatedTestOrder(plan)}>Switch to {plan.label} · ₹{plan.amountRupees}</button>)}
        {blockedPlanOrder.order_status === "pending" && <button className="studio-secondary" type="button" onClick={cancelUnclaimedTestOrder} disabled={checkoutBusy || testPaymentLoading}>Cancel unstarted order and choose a plan</button>}
        {blockedPlanOrder.order_status === "paid" && <button className="studio-primary" type="button" onClick={() => void reconcileTestPaymentTransaction(blockedPlanOrder.transaction_id)} disabled={Boolean(reconcilingTransactionId)}>{reconcilingTransactionId === blockedPlanOrder.transaction_id ? "Verifying payment and publication…" : "Reconcile paid order"}</button>}
        {["requesting", "provider_unknown"].includes(blockedPlanOrder.order_status) && <button className="studio-secondary" type="button" onClick={() => setScreen("test-payments")}>Check existing order status</button>}
        </div>
      </div>}
      </div>
      <div className="bmw-page-heading"><span className="studio-kicker">PUBLISH YOUR WEBSITE</span><h1>{COMMERCIAL_PRICING_PREVIEW?"Publish website":"Choose how to publish"}</h1><p>{(COMMERCIAL_PRICING_PREVIEW || COMMERCIAL_CHECKOUT_UI) ? "One account is bound to one publishing website and its selected template. Edit privately for free, then try or purchase access for that website." : "One account can publish only one website on its free trial. That first website gets 24 hours; every additional website requires a paid plan."}</p></div>
      <div className={"bmw-billing-message"+(COMMERCIAL_PRICING_PREVIEW?" bmw-compact-access-status":"")} role="status"><strong>{trialEntitlement.status === "not_released" ? "Publishing not released yet" : trialEntitlement.status === "checking" ? "Checking trial eligibility" : trialEntitlement.status === "eligible" ? (trialEntitlement.type==="complimentary"?"Complimentary access ready":"Trial eligible") : trialEntitlement.status === "active" ? (trialEntitlement.type === "trial" ? "Trial active" : "Publishing access active") : trialEntitlement.status === "expired" ? "Publishing period expired" : trialEntitlement.error ? "Eligibility check unavailable" : "Trial unavailable"}</strong><span>{trialEntitlement.status === "not_released" ? "Publishing entitlement checks and activation are not enabled in this environment. Your saved draft remains private." : trialEntitlement.status === "checking" ? "Checking this website's eligibility with the server…" : trialEntitlement.status === "eligible" ? (trialEntitlement.type==="complimentary"?"Your private access pass is ready. Its duration starts after successful publication.":SITE_TRIAL_ACTIVATION_ENABLED ? "This account can claim its one 24-hour trial for this website. Activation publishes the saved draft immediately." : "This account is eligible, but activation is held until public expiry protection and private asset delivery are released. Your draft remains private.") : trialEntitlement.status === "active" ? (trialEntitlement.expiresAt ? (trialEntitlement.type === "trial" ? "This website's trial is active until " : "This website's publishing access is active until ") + formatBillingDate(trialEntitlement.expiresAt) + "." : "This website has an active publishing entitlement.") : trialEntitlement.status === "expired" ? "This website's publishing period has ended. A verified paid plan is required to resume it; saved content remains private." : trialEntitlement.error ? "The server entitlement-status service is not installed or could not be reached. This is a system-check failure, not a decision that your account has already used its trial. Your draft remains private." : "This account or website is not eligible for the free trial. Your draft remains private."}</span></div>
      {IS_PRODUCTION_DEPLOYMENT ? <div className="bmw-billing-message" role="status"><strong>Production publishing checkout</strong><span>{SITE_PRODUCTION_PAYMENT_LANE_ENABLED ? "Razorpay Live Mode uses real payments. Publishing access is granted only after server verification. No automatic renewal." : "Production checkout is not released yet. Your saved website stays private until payment, entitlement and publishing checks are enabled."}</span></div> : COMMERCIAL_PRICING_PREVIEW?<p className="bmw-compact-mode">Preview · Razorpay Test Mode · No real charges</p>:<div className="bmw-billing-message" role="status"><strong>Razorpay Test Mode · Preview</strong><span>Preview uses Razorpay Test Mode only. A test payment cannot grant Production publishing access. Live Mode payments are disabled.</span></div>}
      {trialEntitlement.error && <button className="studio-secondary" type="button" onClick={() => setEntitlementRefresh(value => value + 1)}>Retry access check</button>}
      {LEGAL_ACCEPTANCE_PREVIEW && legalPublicationStatus==="held" && <div className="bmw-billing-message" role="status"><strong>Policy review required</strong><span>Your current publication is not public. If your paid access is active, review the policies and republish without paying again.</span></div>}
      {ACCESS_PASS_UI && activeDraft?.draftId && <AccessPassPanel key={user.id+":"+activeDraft.draftId} client={supabase} projectId={activeDraft.projectId} draftId={activeDraft.draftId} disabled={checkoutBusy||trialActivationBusy||upgradeBusy||Boolean(upgradePendingOrder)||Boolean(blockedPlanOrder&&blockedPlanOrder.order_status!=="paid")} refreshKey={entitlementRefresh} onBusy={setTrialActivationBusy} onClaimed={()=>setEntitlementRefresh(v=>v+1)}/>}
      {currentComplimentaryAction && <button type="button" className="studio-primary" disabled={checkoutBusy||trialActivationBusy||upgradeBusy||Boolean(upgradePendingOrder)||Boolean(blockedPlanOrder)} onClick={()=>void startTrialActivation()}>{trialActivationBusy?"Publishing your website…":currentComplimentaryAction==="activate"?"Publish with complimentary access · ₹0":"Republish with complimentary access · ₹0"}</button>}
      {currentPaidAccess && !IS_PRODUCTION_DEPLOYMENT && <button className="studio-primary" type="button" onClick={() => void startTrialActivation()} disabled={trialActivationBusy || checkoutBusy || upgradeBusy || Boolean(upgradePendingOrder) || Boolean(blockedPlanOrder && blockedPlanOrder.order_status !== "paid")}>{legalPublicationStatus==="held"?"Review policies & republish — no charge":"Publish changes — ₹0"}</button>}
      {COMMERCIAL_PRICING_PREVIEW && activeDraft?.draftId && <CommercialPriceShowcase key={user.id+":"+activeDraft.draftId} client={supabase} draftId={activeDraft.draftId} packageId={activeDraft.packageId} templateName={getSiteStudioTemplate(activeDraft.packageId)?.metadata.name} trialStatus={trialEntitlement.type==="complimentary"?"unavailable":trialEntitlement.status} paidAccess={currentPaidAccess} checkoutUi={COMMERCIAL_CHECKOUT_UI} flexUi={import.meta.env.VITE_FLEX_PUBLISH_REVIEW !== "false"} selection={commercialSelection?.draftId===activeDraft.draftId?commercialSelection.choice:null} checkoutOccupied={Boolean(upgradePendingOrder||blockedPlanOrder||commercialCheckoutSnapshot?.draftId===activeDraft.draftId&&commercialCheckoutSnapshot.state?.reservation)} selectionDisabled={checkoutBusy||trialActivationBusy||upgradeBusy||Boolean(upgradePendingOrder)||Boolean(blockedPlanOrder)||testPaymentLoading||Boolean(testPaymentError)||commercialCheckoutSnapshot?.draftId!==activeDraft.draftId||commercialCheckoutSnapshot.state?.enabled!==true} onSelectPlan={choice=>{setCommercialSelection({draftId:activeDraft.draftId,choice});document.getElementById("commercial-publishing-checkout")?.scrollIntoView({block:"start"});}} trialAction={trialEntitlement.type!=="complimentary"&&!currentPaidAccess?<button className="studio-primary" type="button" onClick={() => void startTrialActivation()} disabled={trialActivationBusy || checkoutBusy || upgradeBusy || !currentTrialAction || Boolean(productionPublicationPending) || Boolean(upgradePendingOrder) || Boolean(blockedPlanOrder)}>{trialActivationBusy ? "Publishing your website…" : currentTrialAction === "republish" ? "Republish — no charge" : trialEntitlement.status === "active" && trialEntitlement.type === "trial" ? "Trial access requires refresh" : trialEntitlement.status === "expired" ? "Trial expired" : trialEntitlement.status === "not_released" ? "Publishing not released yet" : trialEntitlement.status === "checking" ? "Checking eligibility…" : trialEntitlement.status === "eligible" ? SITE_TRIAL_ACTIVATION_ENABLED ? "Start free 24-hour trial" : "Trial activation not released yet" : "Trial unavailable"}</button>:null}/>}
      {COMMERCIAL_CHECKOUT_UI && activeDraft?.draftId && <CommercialCheckout key={user.id+":"+activeDraft.draftId} client={supabase} projectId={activeDraft.projectId} draftId={activeDraft.draftId} requestedSelection={commercialSelection?.draftId===activeDraft.draftId?commercialSelection.choice:null} onClearSelection={()=>setCommercialSelection(null)} onCheckoutState={state=>setCommercialCheckoutSnapshot({draftId:activeDraft.draftId,state})} sharedPlanSelection disabled={checkoutBusy || trialActivationBusy || upgradeBusy || Boolean(upgradePendingOrder)} loadCheckout={loadRazorpayCheckout} reviewPolicies={()=>reviewPublishingPolicies(activeDraft)} confirmPayment={requestPaymentConsent} onBusy={setCheckoutBusy} onVerified={async()=>{setEntitlementRefresh(v=>v+1);await loadSites();await loadTestPaymentTransactions();}}/>}
      {!COMMERCIAL_PRICING_PREVIEW && trialEntitlement.type!=="complimentary" && <article className="bmw-billing-trial" aria-label="24-hour free trial">
        <div className="bmw-billing-trial__copy"><span className="bmw-billing-plan__eyebrow">NO PAYMENT DETAILS REQUIRED</span><h2>1-day free trial</h2><p>{(COMMERCIAL_PRICING_PREVIEW || COMMERCIAL_CHECKOUT_UI) ? "One 24-hour trial per eligible account, bound to this website. When the trial expires, purchase access to resume publication of the same website." : "Only your first website can use this account's one free trial. It stays public for 24 hours, then pauses automatically. A second website or resuming after expiry requires a paid plan."}</p><span className="bmw-billing-plan__detail">One website per account · 24 hours · ₹0</span></div>
        <div className="bmw-billing-trial__price"><strong>₹0</strong><span>for 24 hours</span></div>
        <button className="studio-primary" type="button" onClick={() => void startTrialActivation()} disabled={trialActivationBusy || checkoutBusy || upgradeBusy || !currentTrialAction || Boolean(productionPublicationPending) || Boolean(upgradePendingOrder) || Boolean(blockedPlanOrder)}>{trialActivationBusy ? "Publishing your website…" : currentTrialAction === "republish" ? "Republish — no charge" : trialEntitlement.status === "active" && trialEntitlement.type === "trial" ? "Trial access requires refresh" : trialEntitlement.status === "expired" ? "Trial expired" : trialEntitlement.status === "not_released" ? "Publishing not released yet" : trialEntitlement.status === "checking" ? "Checking eligibility…" : trialEntitlement.status === "eligible" ? SITE_TRIAL_ACTIVATION_ENABLED ? "Start free 24-hour trial" : "Trial activation not released yet" : "Trial unavailable"}</button>
      </article>}
      {!COMMERCIAL_PRICING_PREVIEW&&<><div className="bmw-billing-section-title"><h2>One-time publishing plans</h2><p>Publishing starts only after payment is verified. No automatic renewal.</p></div><PublishingPlanBenefits/></>}
      {!COMMERCIAL_PRICING_PREVIEW && !COMMERCIAL_CHECKOUT_UI && <div className="bmw-billing-plans" aria-label="Paid publishing plans">
        {PUBLISHING_PLANS.map((plan) => <article className={"bmw-billing-plan" + (plan.id === "publish_6_months" ? " bmw-billing-plan--best-value" : "")} key={plan.id}>
          <span className="bmw-billing-plan__eyebrow">ONE-TIME PAYMENT</span><h3>{plan.label}</h3>
          <strong className="bmw-billing-plan__price">₹{plan.amountRupees.toLocaleString("en-IN")}</strong>
          <p>{plan.durationDays} days of public hosting for one website and its selected template.</p>
          {plan.savingsRupees > 0 ? <span className="bmw-billing-plan__saving">Save ₹{plan.savingsRupees} vs monthly</span> : <span className="bmw-billing-plan__detail">Flexible short-term option</span>}
          <span className="bmw-billing-plan__detail">No automatic renewal</span>
          <button className="studio-secondary" type="button" onClick={() => void startPaidCheckout(plan)} disabled={checkoutBusy || trialActivationBusy || upgradeBusy || Boolean(upgradePendingOrder) || testPaymentLoading || Boolean(testPaymentError) || Boolean(blockedPlanOrder) || (IS_PRODUCTION_DEPLOYMENT ? !statusChecked || !SITE_PRODUCTION_PAYMENT_LANE_ENABLED || !productionBillingChecked || billingLoading || Boolean(productionPublicationPending?.projectId === activeDraft.projectId) || (IS_PRODUCTION_DEPLOYMENT || SITE_TEST_RENEWAL_READY ? currentPaidAccess : billingByProject.get(activeDraft.projectId)?.billing_status === "active") : (!SITE_TEST_PAYMENT_LANE_ENABLED || !testHistoryReady || !renewalChecksReady || (IS_PRODUCTION_DEPLOYMENT || SITE_TEST_RENEWAL_READY ? currentPaidAccess : billingByProject.get(activeDraft.projectId)?.billing_status === "active")))}>{checkoutBusy ? "Preparing secure checkout…" : testPaymentLoading ? "Checking existing orders…" : blockedPlanOrder ? "Resolve existing order first" : testPaymentError ? "Order status unavailable — retry check" : IS_PRODUCTION_DEPLOYMENT ? !SITE_PRODUCTION_PAYMENT_LANE_ENABLED ? "Production checkout not released yet" : !statusChecked || !productionBillingChecked || billingLoading ? "Checking existing publishing access…" : (IS_PRODUCTION_DEPLOYMENT || SITE_TEST_RENEWAL_READY ? currentPaidAccess : billingByProject.get(activeDraft.projectId)?.billing_status === "active") ? "Publishing access already active" : "Continue to secure checkout" : (IS_PRODUCTION_DEPLOYMENT || SITE_TEST_RENEWAL_READY ? currentPaidAccess : billingByProject.get(activeDraft.projectId)?.billing_status === "active") ? "Publishing access already active" : SITE_TEST_PAYMENT_LANE_ENABLED ? !testHistoryReady || !renewalChecksReady ? "Checking existing access…" : SITE_TEST_RENEWAL_READY && trialEntitlement.status === "expired" ? "Renew securely in Test Mode" : "Pay securely in Test Mode" : "Test Mode setup not enabled yet"}</button>
        </article>)}
      </div>
      }
      {!COMMERCIAL_PRICING_PREVIEW && !COMMERCIAL_CHECKOUT_UI && (SITE_TEST_PAYMENT_UPGRADES_ENABLED || (IS_PRODUCTION_DEPLOYMENT && SITE_PRODUCTION_PAYMENT_LANE_ENABLED)) &&
        (IS_PRODUCTION_DEPLOYMENT || SITE_TEST_RENEWAL_READY ? currentPaidAccess : billingByProject.get(activeDraft.projectId)?.billing_status === "active") && (
        <section className="bmw-billing-message" aria-label="Upgrade publishing plan">
          <strong>Upgrade this website's current plan</strong>
          <span>Your unused paid time is credited against the higher plan. The server calculates the exact amount before checkout. The new full plan period begins only after successful payment verification.</span>
          <div className="bmw-billing-plans">
            {PUBLISHING_PLANS.filter((plan) =>
              plan.amountPaise > Number(billingByProject.get(activeDraft.projectId)?.amount_minor || 0)
            ).map((plan) => (
              <button className="studio-secondary" type="button" key={plan.id}
                onClick={() => void startUpgradeCheckout(plan)}
                disabled={upgradeBusy || checkoutBusy || trialActivationBusy || Boolean(upgradePendingOrder)}>
                {upgradeBusy ? "Preparing upgrade…" : "Upgrade to " + plan.label}
              </button>
            ))}
          </div>
        </section>
      )}
      {!IS_PRODUCTION_DEPLOYMENT && <button className="studio-secondary" type="button" onClick={() => setScreen("test-payments")}>View Test Mode transaction details</button>}
      <p className="bmw-billing-footnote">{IS_PRODUCTION_DEPLOYMENT ? "Production checkout requires approved Live payment configuration and public entitlement protection. Do not repeat an uncertain payment." : "This Preview workspace is configured for Razorpay Test Mode. Test payments do not activate Production access."}</p>
    </section>
  </StudioRefreshShell>;


  if (screen === "test-payments" && activeDraft) return <StudioRefreshShell className="studio-billing-page studio-test-payments-page" activeScreen="billing" breadcrumb="Test Mode transactions" onNavigate={(next) => { if (next === "sites") { setScreen("sites"); return; } setScreen(next); }} onSignOut={onSignOut} actions={<StudioWorkspaceAccountMenu email={user.email} {...accountRefundProps} error={error || testPaymentError} notice={notice} updatesOpen={workspaceUpdatesOpen} profileOpen={workspaceProfileOpen} onToggleUpdates={()=>{setWorkspaceUpdatesOpen((value)=>!value);setWorkspaceProfileOpen(false);}} onToggleProfile={()=>{setWorkspaceProfileOpen((value)=>!value);setWorkspaceUpdatesOpen(false);}} onOpenProfile={()=>{setWorkspaceProfileOpen(false);setScreen("profile");}} onSignOut={onSignOut}/>}>
    <section className="studio-dashboard bmw-billing-layout studio-test-payments">
      <button className="studio-back" type="button" onClick={() => { setTestPaymentLoading(true); setScreen("publish-plans"); }}><ArrowLeft size={16}/> Back to plans</button>
      <div className="bmw-page-heading"><span className="studio-kicker">RAZORPAY TEST MODE</span><h1>{COMMERCIAL_PRICING_PREVIEW?"Website payments":"Test transactions"}</h1><p>{COMMERCIAL_PRICING_PREVIEW?"Payment records for this website only.":"Order and payment records for this website, including server verification and webhook delivery."}</p></div>
      <div className="bmw-billing-message" role="status"><strong>Test Mode payment records · Owner only</strong><span>Only the signed-in owner can view these records. A verified captured payment activates the selected plan. Public access also depends on publishing and policy checks.</span></div>
      {testPaymentError && <div className="studio-alert" role="alert">{testPaymentError}<button className="studio-secondary" type="button" onClick={() => void loadTestPaymentTransactions()}>Try again</button></div>}
      {COMMERCIAL_PRICING_PREVIEW && <FinanceHistory key={user.id+":"+activeDraft.projectId} client={supabase} projectId={activeDraft.projectId} sites={sites} disabled={checkoutBusy} onRecover={()=>setScreen("publish-plans")}/>}
      {(COMMERCIAL_PRICING_PREVIEW || COMMERCIAL_CHECKOUT_UI) ? <LegacyHistoryArchive archive={COMMERCIAL_PRICING_PREVIEW} needsRecovery={Boolean(blockedPlanOrder)} action={blockedPlanOrder?.order_status==="pending"&&<button type="button" className="studio-secondary" disabled={checkoutBusy||testPaymentLoading} onClick={()=>void cancelUnclaimedTestOrder()}>Cancel unstarted legacy order</button>}><CommercialBillingHistory key={user.id+":"+activeDraft.projectId} client={supabase} projectId={activeDraft.projectId} sites={sites} onReconcile={reconcileTestPaymentTransaction} disabled={Boolean(reconcilingTransactionId)} onRefreshAccess={()=>void loadTestPaymentTransactions()}/></LegacyHistoryArchive> : testPaymentLoading || (!testHistoryReady && !testPaymentError) ? <StudioLoadingSkeleton variant="rows" count={2}/> : testPaymentTransactions.length ? <div className="studio-test-payment-list">
        {testPaymentTransactions.map((item) => {
          const plan = PUBLISHING_PLANS.find((entry) => entry.id === item.plan_id);
          const status = String(item.order_status || "unknown").replaceAll("_", " ");
          return <article className="studio-test-payment-card" key={item.transaction_id}>
            <div className="studio-test-payment-card__top"><div><span className="studio-kicker">{plan?.label || item.plan_id || "Publishing plan"}</span><h2>₹{(Number(item.amount_minor || 0) / 100).toLocaleString("en-IN")} {item.currency || "INR"}</h2></div><span className={"studio-support-status " + (item.order_status === "paid" ? "is-resolved" : "")}>{status}</span></div>
            {["paid", "created", "provider_unknown", "requesting"].includes(item.order_status) && !(SITE_TEST_RENEWAL_READY && isVerifiedHistoricalPayment(item)) && <button className="studio-secondary" type="button" onClick={() => void reconcileTestPaymentTransaction(item.transaction_id)} disabled={Boolean(reconcilingTransactionId)}>{reconcilingTransactionId === item.transaction_id ? "Checking Razorpay and repairing access…" : "Reconcile existing order"}</button>}
            <dl className="studio-test-payment-details">
              <div><dt>Order ID</dt><dd>{item.order_id || "Not created"}</dd></div>
              <div><dt>Payment ID</dt><dd>{item.payment_id || "Not received"}</dd></div>
              <div><dt>Verification</dt><dd>{String(item.verification_status || "not started").replaceAll("_", " ")}</dd></div>
              <div><dt>Webhook</dt><dd>{String(item.webhook_status || "not received").replaceAll("_", " ")}</dd></div>
              <div><dt>Duplicate events</dt><dd>{Number(item.duplicate_event_count || 0)}</dd></div>
              <div><dt>Order created</dt><dd>{formatTestPaymentDate(item.created_at)}</dd></div>
              <div><dt>Provider order</dt><dd>{formatTestPaymentDate(item.provider_order_created_at)}</dd></div>
              <div><dt>Checkout verified</dt><dd>{formatTestPaymentDate(item.checkout_verified_at)}</dd></div>
              <div><dt>Webhook received</dt><dd>{formatTestPaymentDate(item.webhook_received_at)}</dd></div>
              <div><dt>Webhook processed</dt><dd>{formatTestPaymentDate(item.webhook_processed_at)}</dd></div>
              <div><dt>Test payment recorded</dt><dd>{formatTestPaymentDate(item.paid_at)}</dd></div>
            </dl>
          </article>;
        })}
      </div> : <div className="bmw-billing-message"><strong>No Test Mode transactions yet</strong><span>When you place a Test Mode order, its provider status and reconciliation history will appear here.</span></div>}
      {!COMMERCIAL_PRICING_PREVIEW && !COMMERCIAL_CHECKOUT_UI && <button className="studio-secondary" type="button" onClick={() => void loadTestPaymentTransactions()} disabled={testPaymentLoading}>Refresh transaction details</button>}
    </section>
  </StudioRefreshShell>;

  if (screen === "billing" && COMMERCIAL_PRICING_PREVIEW) return <StudioRefreshShell className="studio-billing-page" activeScreen="billing" breadcrumb={financeRecoveryRequested?"Payment recovery":"Billing"} onNavigate={setScreen} onSignOut={onSignOut} actions={<StudioWorkspaceAccountMenu email={user.email} {...accountRefundProps} error={error} notice={notice} updatesOpen={workspaceUpdatesOpen} profileOpen={workspaceProfileOpen} onToggleUpdates={()=>{setWorkspaceUpdatesOpen((value)=>!value);setWorkspaceProfileOpen(false);}} onToggleProfile={()=>{setWorkspaceProfileOpen((value)=>!value);setWorkspaceUpdatesOpen(false);}} onOpenProfile={()=>{setWorkspaceProfileOpen(false);setScreen("profile");}} onSignOut={onSignOut}/>}>
    <section className="studio-dashboard bmw-billing-layout bmw-billing-v2 bmw-billing-fresh bmw-publishing-pass">
      <div className="bmw-page-heading bmw-billing-heading"><h1>{financeRecoveryRequested?"Payment recovery":"Billing"}</h1><p>{financeRecoveryRequested?"Check the original payment before starting another checkout.":"Your publishing passes and payments."}</p></div>
      {error&&<div className="studio-alert bmw-billing-page-error" role="alert">{error}</div>}
      <BillingWebsiteFocus key={user.id} sites={sites} publishingPass recoveryOnly={financeRecoveryRequested} refundRequest={billingRefundRequest}>{({scope,setAll,onAttention,attentionRequest,view,setView,openPayment,tabRequest,onLegacyAttention,onLegacyUnavailable,onHistoryUnavailable})=><>
      {financeRecoveryRequested?<button type="button" className="studio-secondary" disabled={Boolean(reconcilingTransactionId)} onClick={()=>setFinanceRecoveryRequested(false)}>Back to billing overview</button>:<>
        <div className="bmw-billing-columns">
          <div className="bmw-billing-overview" id="billing-overview-panel" tabIndex={-1} hidden={Boolean(view)} style={view?{display:"none"}:undefined}>
          <div className="bmw-billing-sites">
            <FinanceWebsiteAccess key={user.id} billingView publishingPass billingAccounts={billingAccounts} billingAccountsConfirmed={!billingLoading&&!billingError} onRefreshAccounts={()=>void loadBillingStatuses()} onPassPayments={id=>openPayment(id)} Preview={SiteCardLivePreview} loadPreview={loadSiteThumbnail} previewRevision={previewRevision} client={supabase} sites={sites} sitesLoading={loading} sitesUnconfirmed={Boolean(error)&&sites.length===0} onReloadSites={()=>void loadSites()} disabled={busy} onManage={site=>void openSite(site,"publish-plans")} onCreate={()=>setScreen("templates")}/>
            {sites.length>0&&<p className="bmw-billing-recovery-hint">Already tried paying? <a href="#billing-payment-activity" onClick={event=>{const target=document.getElementById("billing-payment-activity");if(target){event.preventDefault();openPayment();if(!target.hidden){target.focus({preventScroll:true});target.scrollIntoView({block:"start"});}}}}>Check payment history</a> before paying again.</p>}
          </div>
          <BillingPaymentCentre openPayment={openPayment} onIdentity={customerIdentityPreview?()=>setView(view==="identity"?"":"identity"):undefined} onSupport={CUSTOMER_SUPPORT_ENABLED?()=>setView("support"):undefined} disabled={busy}/>
          <button type="button" className="studio-secondary bmw-interior-archive-link" onClick={()=>setView("legacy")}>Earlier payment records</button>
          </div>
          <BillingPane id="billing-payment-activity" tabIndex={-1} active={view==="transactions"} label="Transactions and payment recovery" className="bmw-billing-activity" onBack={()=>setView("")}>
            <FinanceHistory key={user.id+":all"} billingView passMode tabRequest={tabRequest} onHistoryUnavailable={onHistoryUnavailable} billingScope={scope} onBillingScopeAll={setAll} onAttention={onAttention} attentionRequest={attentionRequest} client={supabase} sites={sites} disabled={busy} onManage={site=>void openSite(site,"publish-plans")}/>
            {refundUpdatesPreview&&CUSTOMER_SUPPORT_ENABLED&&<div className="fv2-card fv2-refund-shortcut"><div><h2>Refund help</h2><p>Open the existing refund support screen.</p></div><button type="button" className="studio-secondary" disabled={busy} onClick={()=>{setSupportProjectId("");setSupportInitialKind("refund");setScreen("help");}}>Open refund requests</button></div>}
          </BillingPane>
        </div>
        {customerIdentityPreview&&<BillingPane id="billing-profile-panel" active={view==="identity"} label="Billing information" onBack={()=>setView("")}><CustomerIdentityPanel key={user.id+":billing-identity"} client={supabase} disabled={busy}/></BillingPane> }
        {CUSTOMER_SUPPORT_ENABLED&&<BillingPane id="billing-support-panel" active={view==="support"} label="Payment support" onBack={()=>setView("")}><BillingSupportEntry onPayments={()=>openPayment()} onRefunds={()=>openPayment("all","refunds")} disabled={busy} onSupport={()=>{setSupportProjectId("");setSupportInitialKind("message");setScreen("help");}}/></BillingPane>}
        {CUSTOMER_SUPPORT_ENABLED&&<section className="bmw-pass-support-link" aria-label="Payment support" hidden={Boolean(view)}><p className="bmw-pass-recovery-note">Use Payment support for payment concerns.</p></section>}
      </>}
      <div id="billing-legacy-panel" tabIndex={-1} className="bmw-interior" hidden={!financeRecoveryRequested&&view!=="legacy"} style={!financeRecoveryRequested&&view!=="legacy"?{display:"none"}:undefined}>{!financeRecoveryRequested&&<button type="button" className="studio-secondary bmw-pass-back bmw-interior-back" onClick={()=>setView("")}><ArrowLeft size={16} aria-hidden="true"/>Back to payment centre</button>}<LegacyHistoryArchive archive needsRecovery={financeRecoveryRequested}><CommercialBillingHistory key={user.id+":all"} billingIdentity onBillingAttention={onLegacyAttention} onBillingUnavailable={onLegacyUnavailable} client={supabase} sites={sites} disabled={busy||Boolean(reconcilingTransactionId)} onManage={site=>void openSite(site,"publish-plans")} onReconcile={reconcileTestPaymentTransaction} onRefreshAccess={()=>void loadBillingStatuses()}/></LegacyHistoryArchive></div>
      <p className="bmw-billing-footnote">Prepaid publishing · No automatic charges. Test Mode only. Test payments never activate Production access.</p>
      </>}</BillingWebsiteFocus>
    </section>
  </StudioRefreshShell>;

  if (screen === "billing") return <StudioRefreshShell className="studio-billing-page" activeScreen="billing" breadcrumb={financeRecoveryRequested?"Payment recovery":"Publishing plans"} onNavigate={setScreen} onSignOut={onSignOut} actions={<StudioWorkspaceAccountMenu email={user.email} {...accountRefundProps} error={error} notice={notice} updatesOpen={workspaceUpdatesOpen} profileOpen={workspaceProfileOpen} onToggleUpdates={()=>{setWorkspaceUpdatesOpen((value)=>!value);setWorkspaceProfileOpen(false);}} onToggleProfile={()=>{setWorkspaceProfileOpen((value)=>!value);setWorkspaceUpdatesOpen(false);}} onOpenProfile={()=>{setWorkspaceProfileOpen(false);setScreen("profile");}} onSignOut={onSignOut}/>}>
    <section className="studio-dashboard bmw-billing-layout">
      {refundReviewTarget && <RefundReviewDialog key={refundReviewTarget.id + ":" + refundReviewTarget.kind} onCancel={()=>setRefundReviewTarget(null)} onSubmit={submitRefundReview}/>}
      <div className="bmw-page-heading"><span className="studio-kicker">BILLING &amp; PLANS</span><h1>{financeRecoveryRequested?"Review earlier payments":"Your website plans"}</h1><p>{financeRecoveryRequested?"Check the original payment across your websites. Do not start another checkout while an earlier order needs resolution.":"See each website's publishing status, plan period, expiry and latest recorded payment. Plans are tied to one website; editing and republishing do not restart the period."}</p></div>
      {financeRecoveryRequested&&<button type="button" className="studio-secondary" disabled={Boolean(reconcilingTransactionId)} onClick={()=>setFinanceRecoveryRequested(false)}>Back to billing overview</button>}
      {!financeRecoveryRequested&&<>
      <SiteTrialReminderPanel onUpgrade={() => document.getElementById("studio-billing-plan-options")?.scrollIntoView({ behavior: "smooth", block: "start" })}/>
      <div className="bmw-billing-message" role="status"><strong>{IS_PRODUCTION_DEPLOYMENT ? "Production billing" : "Preview billing · Razorpay Test Mode"}</strong><span>{IS_PRODUCTION_DEPLOYMENT ? "Production checkout and live payments remain disabled until the separate Production release approvals are complete." : "Preview checkout uses Razorpay Test Mode only. A plan changes only after server-side payment verification. Live payments are disabled."} All paid plans are one-time payments with no automatic renewal. Closing checkout does not cancel an order or prove payment failure; check the same order before trying again.</span></div>
      {billingError && <div className="studio-alert" role="alert">{billingError} <button className="studio-secondary" type="button" onClick={() => void loadBillingStatuses()}>Try again</button></div>}
      <div className="bmw-billing-section-title"><h2>Your website access</h2><p>Trial and paid access status for your websites.</p></div>
      {billingLoading ? <StudioLoadingSkeleton variant="rows" count={3}/> : sites.length ? <div className="bmw-billing-list">
        {sites.map((site) => {
          const account = billingByProject.get(site.id);
          const status = account?.billing_status || "not_started";
          const details = status === "trialing"
            ? { title: "Free 24-hour trial", note: "Trial ends " + formatBillingDate(account.trial_ends_at) }
            : status === "legacy_review"
              ? { title: "Existing website · review pending", note: "This website existed before billing was introduced. No trial date has been assumed." }
              : status === "active"
                ? { title: "Paid publishing active", note: account.billing_period_end ? "Publishing access ends " + formatBillingDate(account.billing_period_end) : "Your paid publishing access is active." }
                : status === "grace"
                  ? { title: "Payment status needs attention", note: account.grace_ends_at ? "Current review window ends " + formatBillingDate(account.grace_ends_at) : "Payment status needs attention." }
                  : status === "paused"
                    ? { title: "Billing paused", note: "Your saved website remains in your workspace. Check its current publication status in My Websites." }
                    : status === "authorization_required"
                      ? { title: "Billing setup pending", note: "Billing setup is incomplete. No new publishing access has been granted." }
                      : status === "authorized"
                        ? { title: "Authorization complete · legacy record", note: "This old subscription authorization is not used by the one-time publishing plans." }
                        : status === "cancelled"
                          ? { title: "Legacy subscription record", note: account.cancelled_at ? "Cancelled " + formatBillingDate(account.cancelled_at) : "No active paid access is recorded." }
                          : status === "completed"
                            ? { title: "Subscription completed · legacy record", note: "This is a previous billing record, not a one-time publishing plan." }
                            : { title: "Trial has not started", note: site.status === "published" ? "Billing record pending. Contact support before paying again." : "Your 24-hour trial starts when the server confirms activation for your first eligible website." };
          const plan = PUBLISHING_PLANS.find((item) => item.id === account?.billing_plan_id);
          const periodStart = account?.billing_period_start || account?.first_published_at;
          const periodEnd = account?.billing_period_end || account?.trial_ends_at;
          const latestAmount = Number(account?.amount_minor);
          const remainingSeconds = periodEnd
            ? Math.floor((new Date(periodEnd).getTime() - Date.now()) / 1000)
            : null;
          return <article className="bmw-billing-record" key={site.id}>
            <div className="bmw-billing-record__main">
              <span className="bmw-billing-record__site">{site.name}</span>
              <strong>{details.title}</strong>
              <p>{details.note}</p>
              {plan ? <p>Plan: {plan.label} · {plan.durationDays} days</p> : COMMERCIAL_CHECKOUT_UI && ["commercial_test_90d","commercial_test_365d","commercial_test_flex","commercial_test_monthly"].includes(account?.billing_plan_id) ? <p>Plan: {account.billing_plan_id==="commercial_test_90d"?"90-day":account.billing_plan_id==="commercial_test_flex"?"Flex":account.billing_plan_id==="commercial_test_monthly"?"Monthly":"Annual"} publishing</p> : null}
              {periodStart ? <p>Started: {formatBillingDate(periodStart)}</p> : null}
              {periodEnd ? <p>Access ends: {formatBillingDate(periodEnd)}</p> : null}
              {Number.isFinite(remainingSeconds) ? <p>{remainingSeconds > 0 ? "Time remaining: " + formatTrialRemaining(remainingSeconds) : "Access period ended"}</p> : null}
              {account?.last_payment_at && Number.isSafeInteger(latestAmount) && latestAmount > 0
                ? <p>Latest recorded plan amount: ₹{(latestAmount / 100).toLocaleString("en-IN")} {account?.currency || "INR"}</p>
                : null}
              {account?.last_payment_at ? <p>Latest payment recorded: {formatBillingDate(account.last_payment_at)}</p> : null}
              <button className="studio-primary" type="button" onClick={() => void openSite(site)} disabled={busy}>Manage this website <ArrowRight size={15}/></button>
            </div>
            <span className={"bmw-billing-status is-" + status}>{status === "not_started" ? "Not started" : status.replaceAll("_", " ")}</span>
          </article>;
        })}
      </div> : <div className="studio-empty"><h2>No websites yet</h2><p>Create a website first, then choose the eligible 24-hour trial or a paid publishing plan.</p><button className="studio-primary" type="button" onClick={() => setScreen("templates")}>Browse templates</button></div>}
      <div className="bmw-billing-trial" aria-label="Free publishing trial">
        <div className="bmw-billing-trial__copy">
          <span className="bmw-billing-plan__eyebrow">START WITHOUT PAYING</span>
          <h2>One free 24-hour trial</h2>
          <p>The first eligible website can claim one trial per account. The trial starts when the server confirms activation. At expiry, public access pauses while your saved website stays in your workspace.</p>
          <span className="bmw-billing-plan__detail">One account · one website · one 24-hour trial</span>
        </div>
        <div className="bmw-billing-trial__price">
          <strong>₹0</strong>
          <span>for 24 hours</span>
        </div>
      </div>
      <div id="studio-billing-plan-options" className="bmw-billing-section-title">
        <h2>Need more time?</h2>
        <p>Choose a one-time publishing duration. No subscription and no automatic renewal.</p>
      </div>
      <PublishingPlanBenefits/>
      {COMMERCIAL_PRICING_PREVIEW && !COMMERCIAL_CHECKOUT_UI ? <div className="bmw-billing-message"><strong>Manage publishing for your saved website</strong><span>Open your website and choose Publish to review its current prices, validity and renewal options. Editing and saving remain free.</span></div> : COMMERCIAL_CHECKOUT_UI ? <div className="bmw-billing-message"><strong>Publishing plans and renewal options</strong><span>Open your saved website to check its exact account-specific price, renewal price and availability. No payment is required to review your options.</span></div> : <div className="bmw-billing-plans" aria-label="One-time publishing plans">
        {PUBLISHING_PLANS.map((plan) => <article className={"bmw-billing-plan" + (plan.id === "publish_6_months" ? " bmw-billing-plan--best-value" : "")} key={plan.id}>
          <span className="bmw-billing-plan__eyebrow">ONE-TIME PAYMENT</span>
          <h3>{plan.label}</h3>
          <strong className="bmw-billing-plan__price">₹{plan.amountRupees.toLocaleString("en-IN")}</strong>
          <p>{plan.durationDays} days of public hosting for one website and its selected template.</p>
          {plan.savingsRupees > 0 ? <span className="bmw-billing-plan__saving">Save ₹{plan.savingsRupees} vs monthly</span> : <span className="bmw-billing-plan__detail">Flexible short-term option</span>}
          <span className="bmw-billing-plan__detail">No automatic renewal</span>
        </article>)}
      </div>}
      {COMMERCIAL_PRICING_PREVIEW && <FinanceHistory key={user.id+":all"} client={supabase} sites={sites} disabled={busy} onManage={site=>void openSite(site,"publish-plans")}/>}
      </>}
      {(COMMERCIAL_PRICING_PREVIEW || COMMERCIAL_CHECKOUT_UI) ? <LegacyHistoryArchive archive={COMMERCIAL_PRICING_PREVIEW} needsRecovery={financeRecoveryRequested}><CommercialBillingHistory key={user.id+":all"} client={supabase} sites={sites} disabled={busy||Boolean(reconcilingTransactionId)} onManage={site=>void openSite(site)} onReconcile={COMMERCIAL_PRICING_PREVIEW?reconcileTestPaymentTransaction:undefined} onRefreshAccess={()=>void loadBillingStatuses()}/></LegacyHistoryArchive> : BILLING_HISTORY_AVAILABLE ? <section className="bmw-billing-payment-history" aria-labelledby="studio-billing-payment-history-title">
        <div className="bmw-billing-section-title"><h2 id="studio-billing-payment-history-title">Payment history</h2><p>Recent one-time orders across your websites. References are masked for safety.</p></div>
        {paymentHistoryError ? <div className="studio-alert" role="alert">{paymentHistoryError}<button className="studio-secondary" type="button" onClick={() => void loadPaymentHistory()} disabled={paymentHistoryLoading}>Try again</button></div> : null}
        {paymentHistoryLoading ? <StudioLoadingSkeleton variant="rows" count={2}/> : paymentHistory.length ? <div className="bmw-billing-list">
          {paymentHistory.map((item) => {
            const siteName = sites.find((site) => site.id === item.project_id)?.name || "Website";
            const plan = PUBLISHING_PLANS.find((entry) => entry.id === item.plan_id);
            const refundReview = item.refundReview;
            const reviewCopy = refundReview ? reviewPresentation(refundReview) : null;
            const statusLabel = item.customer_payment_status === "paid" ? "Paid / verified"
              : item.customer_payment_status === "failed" ? "Failed"
              : item.customer_payment_status === "checking_payment" ? "Checking payment with provider"
              : item.customer_payment_status === "awaiting_payment" ? "Awaiting payment"
              : item.customer_payment_status === "preparing" ? "Preparing checkout"
              : "Processing";
            return <article className="bmw-billing-record" key={item.project_id + ":" + item.order_kind + ":" + item.order_id}>
              <div className="bmw-billing-record__main">
                <span className="bmw-billing-record__site">{siteName}</span>
                <strong>{item.order_kind === "upgrade" ? "Upgrade to " : ""}{plan?.label || item.plan_id || "Publishing plan"} · ₹{(Number(item.amount_minor || 0) / 100).toLocaleString("en-IN")}</strong>
                <p>{statusLabel} · Ordered {formatBillingDate(item.order_created_at)}</p>
                {refundReview && <>
                  <p>Refund review: {reviewCopy.label} · requested {formatBillingDate(refundReview.requested_at || refundReview.captured_at)}</p>
                  <p>{reviewCopy.detail}</p>
                  {refundReview.review_id ? <p>Review reference: {refundReview.review_id}</p> : null}
                  {refundReview.ticket_id ? <p>Support reference {refundReview.ticket_id}</p> : null}
                  {CUSTOMER_SUPPORT_ENABLED && <button className="studio-secondary" type="button" onClick={() => setScreen("help")}>Open support history</button>}
                </>}
                {item.paid_at ? <p>Payment recorded: {formatBillingDate(item.paid_at)}</p> : null}
                <p>Receipt reference: {item.receipt_reference || "Not available"}</p>
                {item.provider_order_reference_masked ? <p>Order: {item.provider_order_reference_masked}</p> : null}
                {item.provider_payment_reference_masked ? <p>Payment: {item.provider_payment_reference_masked}</p> : null}
                {IS_PRODUCTION_DEPLOYMENT && SITE_PRODUCTION_PAYMENT_LANE_ENABLED && canRequestLiveRefundReview(item) ? <button className="studio-secondary" type="button" onClick={() => void requestLiveRefundReview(item)} disabled={paymentHistoryLoading}>Request refund review</button> : null}
              </div>
              <span className={"bmw-billing-status is-" + (item.customer_payment_status || "processing")}>{statusLabel}</span>
            </article>;
          })}
        </div> : <div className="bmw-billing-message"><strong>No payment orders yet</strong><span>When you place a publishing order, its status and masked references will appear here.</span></div>}
      </section> : null}
      <p className="bmw-billing-footnote">Paid plans do not auto-renew. Each plan belongs to one website and template. You can edit and republish that website while access is active; republishing does not reset expiry. To publish, renew or upgrade, choose Manage this website and continue through its publish and billing flow. Downloadable tax invoices are not available in this first-launch view.</p>
    </section>
  </StudioRefreshShell>;

  if (screen === "affiliate" && AFFILIATE_ENABLED) return <StudioRefreshShell className="studio-affiliate-page" activeScreen="affiliate" breadcrumb="Affiliate" onNavigate={setScreen} onSignOut={onSignOut} error={error} actions={<StudioWorkspaceAccountMenu email={user.email} {...accountRefundProps} error={error} notice={notice} updatesOpen={workspaceUpdatesOpen} profileOpen={workspaceProfileOpen} onToggleUpdates={()=>{setWorkspaceUpdatesOpen((value)=>!value);setWorkspaceProfileOpen(false);}} onToggleProfile={()=>{setWorkspaceProfileOpen((value)=>!value);setWorkspaceUpdatesOpen(false);}} onOpenProfile={()=>{setWorkspaceProfileOpen(false);setScreen("profile");}} onSignOut={onSignOut}/>}>
    <section className="studio-dashboard bmw-affiliate-layout">
      <Suspense fallback={<StudioLoadingState title="Opening Affiliate" description="Loading your account and earnings…" variant="rows" count={3}/>}>
        <LazyAffiliatePanel key={user.id} supabase={supabase} userId={user.id} enabled origin={window.location.origin} financeV2={COMMERCIAL_PRICING_PREVIEW}/>
      </Suspense>
    </section>
  </StudioRefreshShell>;

  if (screen === "templates") {
    // The HTML importer is archived. Keep its package registered only so existing
    // imported drafts can still render and reopen; do not offer new imports.
    const galleryTemplatePackages = availableTemplatePackages;
    const visibleTemplates = galleryTemplatePackages.filter((templatePackage) => {
      const query = templateSearch.trim().toLowerCase();
      const searchable = [templatePackage.metadata.name, templatePackage.metadata.description, templatePackage.metadata.category, ...(templatePackage.metadata.tags || []), ...(templatePackage.metadata.useCases || [])];
      const matchesQuery = !query || searchable.some((value) => String(value || "").toLowerCase().includes(query));
      const matchesCategory = templateCategory === "all" || templatePackage.metadata.category.toLowerCase() === templateCategory;
      const matchesTier = templateTier === "all" || (templatePackage.metadata.tier || "free") === templateTier;
      return matchesQuery && matchesCategory && matchesTier;
    });
    const templateCategories = ["all", ...new Set(galleryTemplatePackages.map((item) => item.metadata.category.toLowerCase()))];
    const templateTiers = ["all", ...new Set(galleryTemplatePackages.map((item) => item.metadata.tier || "free"))];
    return <StudioRefreshShell className="studio-template-gallery-shell" activeScreen="templates" breadcrumb="Templates" onNavigate={setScreen} onSignOut={onSignOut} error={error} search={<label className="studio-workspace-search studio-reference-search">
              <Search size={17}/><input aria-label="Search templates" type="search" placeholder="Search templates…" value={templateSearch} onChange={(event) => setTemplateSearch(event.target.value)}/>
              {templateSearch && <button type="button" aria-label="Clear template search" onClick={() => setTemplateSearch("")}><X size={15}/></button>}
            </label>} actions={<StudioWorkspaceAccountMenu email={user.email} {...accountRefundProps} error={error} notice={notice} updatesOpen={workspaceUpdatesOpen} profileOpen={workspaceProfileOpen} onToggleUpdates={()=>{setWorkspaceUpdatesOpen((value)=>!value);setWorkspaceProfileOpen(false);}} onToggleProfile={()=>{setWorkspaceProfileOpen((value)=>!value);setWorkspaceUpdatesOpen(false);}} onOpenProfile={()=>{setWorkspaceProfileOpen(false);setScreen("profile");}} onSignOut={onSignOut}/>} >
        
          <section className="studio-dashboard studio-dashboard-v2 studio-reference-dashboard studio-template-gallery-dashboard">
            <div className="studio-heading studio-heading-v2 studio-reference-heading">
              <div><span className="studio-kicker">YOUR WORKSPACE</span><h1>Templates</h1><p>Find a design that fits your idea, then make it yours.</p></div>
              <div className="studio-template-heading-actions"><button className="studio-secondary studio-template-back-button" type="button" onClick={() => setScreen("sites")}><ArrowLeft size={16}/> Back to My Sites</button></div>
            </div>
            <StudioTemplateGalleryControls visibleCount={visibleTemplates.length} totalCount={galleryTemplatePackages.length} templateCategories={templateCategories} templateTiers={templateTiers} packages={galleryTemplatePackages} templateCategory={templateCategory} templateTier={templateTier} onCategoryChange={setTemplateCategory} onTierChange={setTemplateTier}/>
            {visibleTemplates.length ? <div className="studio-template-gallery-grid">
              {visibleTemplates.map((templatePackage) => {
                const packageId = templatePackage.manifest.packageId;
                const paletteOptions = getTemplatePreviewPalettes(packageId);
                const selectedPaletteId = templatePaletteSelections[packageId] || paletteOptions[0]?.id || "";
                return <StudioTemplateCard key={packageId} templatePackage={templatePackage} Preview={TemplateGalleryLivePreview}
                  selectedPaletteId={selectedPaletteId}
                  onPaletteChange={(paletteId) => setTemplatePaletteSelections((current) => ({ ...current, [packageId]: paletteId }))}
                  onPreview={(id, paletteId) => { setSelectedTemplateId(id); setPreviewThemePreset(paletteId || ""); setShowTemplateSamples(true); setScreen("template-preview"); }}
                  onUse={(id,document)=>COMMERCIAL_PRICING_PREVIEW ? showTemplateStart(id,selectedPaletteId,"templates") : createSite(id,document)} busy={busy}/>;
              })}
            </div> : <div className="studio-empty studio-reference-empty studio-template-gallery-empty"><div className="studio-empty-icon"><Search size={23}/></div><h2>No matching templates</h2><p>Try another search or choose a different category.</p><button className="studio-secondary" type="button" onClick={() => {setTemplateSearch("");setTemplateCategory("all");setTemplateTier("all");}}>Clear filters</button></div>}
            <footer className="studio-template-gallery-footer"><span>BRINGMYWEB / SITE STUDIO</span><span>{visibleTemplates.length} templates shown</span></footer>
          </section>
    </StudioRefreshShell>;
  }
  if(screen==="template-start"&&COMMERCIAL_PRICING_PREVIEW){
    const chosen=availableTemplatePackages.find(p=>p.manifest.packageId===selectedTemplateId&&p.metadata.status==="active");
    if(!chosen)return <main className="studio-app"><section className="studio-empty"><h1>Design unavailable</h1><button type="button" className="studio-primary" onClick={()=>setScreen("templates")}>Return to templates</button></section></main>;
    return <main className="studio-app"><FinanceTemplateStart key={user.id+":"+selectedTemplateId} client={supabase} packageId={selectedTemplateId} templateName={chosen.metadata.name} checkoutUi={COMMERCIAL_CHECKOUT_UI} flexUi={import.meta.env.VITE_FLEX_PUBLISH_REVIEW !== "false"} busy={busy} error={error} onBack={()=>{setError("");setScreen(templateStartSource);}} onContinue={async()=>{
      if(busy||templateStartLock.current||screenRef.current!=="template-start")return;
      templateStartLock.current=true;
      try{const selectedDocument=applyTemplatePreviewPalette(selectedTemplateId,chosen.defaultDocument,previewThemePreset);await createSite(selectedTemplateId,selectedDocument);}finally{templateStartLock.current=false;}
    }}/></main>;
  }
  if (screen === "template-preview") return <main className="studio-app studio-template-preview">
    <header className="studio-nav"><button className="studio-back" type="button" onClick={()=>setScreen("templates")}><ArrowLeft size={16}/> Templates</button><span className="studio-brand"><Sparkles size={17}/> {getSiteStudioTemplate(selectedTemplateId)?.metadata.name || "TEMPLATE PREVIEW"}</span><button className="studio-primary" type="button" onClick={() => {
        const templatePackage = getSiteStudioTemplate(selectedTemplateId);
        const sourceDocument = templatePackage?.defaultDocument;
        const selectedDocument = sourceDocument
          ? applyTemplatePreviewPalette(selectedTemplateId, sourceDocument, previewThemePreset)
          : null;
        if(COMMERCIAL_PRICING_PREVIEW){showTemplateStart(selectedTemplateId,previewThemePreset,"template-preview");return;}
        void createSite(selectedTemplateId, selectedDocument);
      }} disabled={busy}>{busy ? "Creating draft…" : "Use this template"} <ArrowRight size={16}/></button></header>
    {error && <div className="studio-alert" role="alert">{error}</div>}
    <div className="studio-template-preview-toolbar" role="group" aria-label="Preview device size"><span>Preview size</span><button type="button" className={previewViewport === "desktop" ? "is-active" : ""} aria-pressed={previewViewport === "desktop"} onClick={() => setPreviewViewport("desktop")}>Desktop</button><button type="button" className={previewViewport === "tablet" ? "is-active" : ""} aria-pressed={previewViewport === "tablet"} onClick={() => setPreviewViewport("tablet")}>Tablet</button><button type="button" className={previewViewport === "mobile" ? "is-active" : ""} aria-pressed={previewViewport === "mobile"} onClick={() => setPreviewViewport("mobile")}>Mobile</button></div>
    {supportsSampleContent(selectedTemplateId) && <div className="studio-template-preview-toolbar" role="group" aria-label="Sample content"><span>Sample content</span><button type="button" aria-pressed={showTemplateSamples} className={showTemplateSamples ? "is-active" : ""} onClick={() => setShowTemplateSamples(true)}>With samples</button><button type="button" aria-pressed={!showTemplateSamples} className={!showTemplateSamples ? "is-active" : ""} onClick={() => setShowTemplateSamples(false)}>Without samples</button><small>Example photos and details are for preview only. Stock subjects are not actual customers, teachers or endorsers.</small></div>}
    {getTemplatePreviewPalettes(selectedTemplateId).length > 0 && <details className="studio-template-preview-palette" aria-label="Try colour palettes"><summary title="Try a colour palette">Color Palettes</summary>
      <div className="studio-template-preview-palette-options">{getTemplatePreviewPalettes(selectedTemplateId).map((preset) => <button type="button" key={preset.id} className={previewThemePreset === preset.id ? "is-active" : ""} aria-label={"Preview " + preset.label + " palette"} aria-pressed={previewThemePreset === preset.id} onClick={() => setPreviewThemePreset(preset.id)}>
        <span className="studio-template-preview-palette-swatches" aria-hidden="true">{preset.swatches.map((color) => <i key={color} style={{ background: color }}/>)}</span>
        <span>{preset.label}</span>
      </button>)}</div>
    </details>}
    <div className={"studio-template-preview-frame is-" + previewViewport}>
      {(() => {
        const templatePackage = getSiteStudioTemplate(selectedTemplateId);
        const TemplateRenderer = templatePackage?.Renderer;
        const sourceDocument = templatePackage?.defaultDocument;
        const previewDocument = applyTemplatePreviewPalette(selectedTemplateId, sourceDocument, previewThemePreset);
        if (!TemplateRenderer || templatePackage.metadata.status !== "active") return <div className="studio-empty">Select an available template to preview.</div>;
        if (!showTemplateSamples || !supportsSampleContent(selectedTemplateId)) return <TemplateRenderer document={previewDocument} preview />;
        const display = buildCatalogueSamplePreview(selectedTemplateId, previewDocument, {}, true);
        return <TemplateRenderer document={display.document} assetUrls={display.assetUrls} preview />;
      })()}
    </div>
  </main>;

  if (screen === "help") return CUSTOMER_SUPPORT_ENABLED
    ? <SiteCustomerSupportPage user={user} sites={sites} initialProjectId={supportProjectId} initialKind={supportInitialKind} supportPackageId={sites.some(s=>s.id===supportProjectId)?siteDraftIndex[supportProjectId]?.package_id:null} onNavigate={next=>{setSupportInitialKind("review");setSupportProjectId("");setScreen(next);}} onSignOut={onSignOut} actions={<StudioWorkspaceAccountMenu email={user.email} {...accountRefundProps} error={error} notice={notice} updatesOpen={workspaceUpdatesOpen} profileOpen={workspaceProfileOpen} onToggleUpdates={()=>{setWorkspaceUpdatesOpen(v=>!v);setWorkspaceProfileOpen(false);}} onToggleProfile={()=>{setWorkspaceProfileOpen(v=>!v);setWorkspaceUpdatesOpen(false);}} onOpenProfile={()=>{setWorkspaceProfileOpen(false);setSupportInitialKind("review");setScreen("profile");}} onSignOut={onSignOut}/>}/>
    : <StudioRefreshShell className="studio-help-disabled" activeScreen="sites" breadcrumb="My workspace" onNavigate={setScreen} onSignOut={onSignOut}><section className="studio-empty" role="status"><h1>Help &amp; Feedback is not activated</h1><p>Customer support remains unavailable until its Production release gates are approved.</p></section></StudioRefreshShell>;

  if (screen === "profile") return <StudioRefreshShell className="studio-profile-page" activeScreen="profile" breadcrumb="Profile & security" onNavigate={setScreen} onSignOut={onSignOut} actions={<StudioWorkspaceAccountMenu email={user.email} {...accountRefundProps} error={error} notice={notice} updatesOpen={workspaceUpdatesOpen} profileOpen={workspaceProfileOpen} onToggleUpdates={()=>{setWorkspaceUpdatesOpen((value)=>!value);setWorkspaceProfileOpen(false);}} onToggleProfile={()=>{setWorkspaceProfileOpen((value)=>!value);setWorkspaceUpdatesOpen(false);}} onOpenProfile={()=>{setWorkspaceProfileOpen(false);setScreen("profile");}} onSignOut={onSignOut}/>}>
    <section className="studio-dashboard bmw-account-layout">
      <div className="bmw-page-heading"><span className="studio-kicker">YOUR ACCOUNT</span><h1>Profile &amp; security</h1><p>Manage your password and account access.</p></div>
      <div className="bmw-account-identity"><span><ShieldCheck size={22}/></span><div><small>Signed in as</small><strong>{user.email}</strong></div></div>
      {customerIdentityPreview&&<CustomerIdentityPanel key={user.id+":account-identity"} mode="account" client={supabase} disabled={profileSaving||deletionBusy}/> }
      <form className="bmw-account-card" onSubmit={updatePassword}>
        <h2>Change password</h2>
        <label htmlFor="studio-profile-new-password">New password<input id="studio-profile-new-password" type="password" autoComplete="new-password" aria-describedby="studio-profile-password-hint" minLength="8" required value={profilePassword} onChange={e=>setProfilePassword(e.target.value)} /></label>
        <p className="studio-profile-password-hint" id="studio-profile-password-hint">Use at least 8 characters for your new password.</p>
        <label htmlFor="studio-profile-confirm-password">Confirm new password<input id="studio-profile-confirm-password" type="password" autoComplete="new-password" aria-invalid={Boolean(profilePasswordConfirm && profilePassword !== profilePasswordConfirm)} aria-describedby="studio-profile-confirm-feedback" minLength="8" required value={profilePasswordConfirm} onChange={e=>setProfilePasswordConfirm(e.target.value)} /></label>
        <p className="studio-profile-password-feedback" id="studio-profile-confirm-feedback" role="status" aria-live="polite">{profilePasswordConfirm && profilePassword !== profilePasswordConfirm ? "These passwords don't match yet." : profilePasswordConfirm ? "Passwords match." : ""}</p>
        {profileError && <div className="studio-alert" role="alert">{profileError}</div>}
        {profileNotice && <div className="studio-success" role="status">{profileNotice}</div>}
        <button className="studio-primary" type="submit" disabled={profileSaving}>{profileSaving ? "Updating…" : "Update password"}</button>
      </form>
      {SITE_ACCOUNT_DELETION_ENABLED && <form className="bmw-account-card bmw-account-card--danger" onSubmit={deleteMyAccount}>
        <h2>Delete account permanently</h2>
        <p>This removes your account and websites. Required financial records may be retained separately. This action cannot be undone. Sign in again before confirming if your session is not recent.</p>
        {customerIdentityPreview&&<div className="bmw-account-retained-documents">
          <p>Before deleting your account, download any available receipts or refund acknowledgements from Billing. Once your account is deleted, you cannot sign in to retrieve those documents.</p>
          {!deletionPaymentBlocked&&<button className="studio-secondary" type="button" disabled={deletionBusy} onClick={()=>setScreen("billing")}>Review &amp; download receipts</button>}
          {CUSTOMER_SUPPORT_ENABLED&&!deletionPaymentBlocked&&<button className="studio-secondary" type="button" disabled={deletionBusy} onClick={()=>setScreen("help")}>Ask about unavailable documents</button>}
        </div>}
        <label htmlFor="studio-delete-email">Confirm your email<input id="studio-delete-email" type="email" autoComplete="email" required value={deletionEmail} onChange={e=>setDeletionEmail(e.target.value)} disabled={deletionBusy}/></label>
        <label htmlFor="studio-delete-confirmation">Type DELETE<input id="studio-delete-confirmation" autoComplete="off" required value={deletionConfirmation} onChange={e=>setDeletionConfirmation(e.target.value)} disabled={deletionBusy}/></label>
        {deletionMessage && <p className="studio-alert" role="alert">{deletionMessage}</p>}
        {deletionPaymentBlocked && <button className="studio-secondary" type="button" onClick={()=>setScreen("billing")}>Check Billing</button>}
        {deletionPaymentBlocked && CUSTOMER_SUPPORT_ENABLED && <button className="studio-secondary" type="button" onClick={()=>setScreen("help")}>Contact support</button>}
        <button className="studio-secondary" type="submit" disabled={deletionBusy || profileSaving || !user.email || deletionEmail.trim().toLowerCase() !== user.email.trim().toLowerCase() || deletionConfirmation !== "DELETE"}>{deletionBusy ? "Deleting…" : "Permanently delete account"}</button>
      </form>}
      <button className="studio-back studio-profile-signout" type="button" onClick={onSignOut} disabled={deletionBusy}><LogOut size={16}/> Sign out</button>
    </section>
  </StudioRefreshShell>;

  if (screen === "privacy-settings" && activeDraft) return <SitePrivacySettings
    activeDraft={activeDraft}
    onBack={() => setScreen("site-preview")}
    onPublish={() => publish(activeDraft)}
    externalError={error}
    onSaved={() => setNotice("Privacy settings saved. Republish this website to create the immutable privacy snapshot for visitors.")}
  />;

  if (screen === "site-preview" && activeDraft) return <main className="studio-app studio-site-preview-page">
    <header className="studio-nav">
      <button className="studio-back" type="button" onClick={()=>{setScreen("sites");void loadSites();}}><ArrowLeft size={16}/> My Sites</button>
      <span className="studio-brand"><Sparkles size={17}/> WEBSITE PREVIEW</span>
      <div className="studio-preview-actions">
        <button className="studio-secondary" type="button" onClick={()=>setScreen("privacy-settings")}><ShieldCheck size={16}/> Privacy & Forms</button>
        <button className="studio-secondary" type="button" onClick={()=>setScreen("editor-mode")}>Edit website</button><button className="studio-primary" type="button" onClick={()=>void publish(activeDraft)} disabled={busy}>Publish website <ArrowRight size={16}/></button>
      </div>
    </header>
    <div className="studio-preview-banner" role="status" aria-live="polite">Private preview · Only you can see this version until you publish it. Publish when you are ready.</div>
    {(() => { const TemplateRenderer = getSiteStudioTemplate(activeDraft.packageId)?.Renderer; return TemplateRenderer ? <div className="studio-customer-site-renderer"><TemplateRenderer document={activeDraft.document} preview assetUrls={assetUrls} /></div> : <div className="studio-alert">This template release is not installed.</div>; })()}
  </main>;

  if (screen === "inbox" && inboxSite) {
    const inboxPackage = getSiteStudioTemplate(inboxPackageId);
    const ownerDashboard = inboxPackage?.manifest?.ownerDashboard;
    const hasCustomDashboard = ownerDashboard?.contractVersion === 1 && ownerDashboard.type === "custom-enquiry";
    const dashboardFields = Array.isArray(ownerDashboard?.messageFields) ? ownerDashboard.messageFields : [];
    const filterField = dashboardFields.find((field) => field.id === ownerDashboard?.filterFieldId);
    const enquiryValue = (message, label) => {
      const line = String(message || "").split(/\r?\n/).find((entry) => entry.startsWith(label + ":"));
      return line ? line.slice(label.length + 1).trim() : "Not provided";
    };
    const enquiryTypes = filterField
      ? [...new Set(enquiries.map((item) => enquiryValue(item.message, filterField.messageLabel)).filter((value) => value !== "Not provided"))].sort((a, b) => a.localeCompare(b))
      : [];
    const normalizedSearch = enquirySearch.trim().toLowerCase();
    const visibleStructuredSubmissions = structuredSubmissions.filter(item => {
      const summary = item.summary_snapshot || {};
      const answerText = (item.answers_snapshot || []).map(answer => [answer.labelSnapshot, answer.displayValue, answer.value].join(" ")).join(" ");
      const matchesSearch = !normalizedSearch || [item.form_title_snapshot, summary.senderName, summary.senderEmail, summary.senderPhone, summary.subjectLine, answerText].some(value => String(value || "").toLowerCase().includes(normalizedSearch));
      const matchesStatus = submissionStatusFilter === "all" || item.status === submissionStatusFilter;
      return matchesSearch && matchesStatus;
    }).sort((a,b) => new Date(b.submitted_at || 0).getTime() - new Date(a.submitted_at || 0).getTime());
    const visibleEnquiries = enquiries.filter((item) => {
      const hasContact = Boolean(item.sender_email || item.sender_phone);
      const matchesSearch = !normalizedSearch || [item.sender_name, item.sender_email, item.sender_phone, item.message].some((value) => String(value || "").toLowerCase().includes(normalizedSearch));
      const matchesType = !filterField || enquiryTypeFilter === "all" || enquiryValue(item.message, filterField.messageLabel) === enquiryTypeFilter;
      const matchesContact = enquiryContactFilter === "all" || (enquiryContactFilter === "with-contact" ? hasContact : !hasContact);
      return matchesSearch && matchesType && matchesContact;
    }).sort((a, b) => {
      const difference = new Date(a.created_at || 0).getTime() - new Date(b.created_at || 0).getTime();
      return enquirySort === "oldest" ? difference : -difference;
    });
    return <StudioRefreshShell className="studio-inbox-page" activeScreen="sites" breadcrumb="Unified Responses" onNavigate={setScreen} onSignOut={onSignOut} actions={<StudioWorkspaceAccountMenu email={user.email} {...accountRefundProps} error={error} notice={notice} updatesOpen={workspaceUpdatesOpen} profileOpen={workspaceProfileOpen} onToggleUpdates={()=>{setWorkspaceUpdatesOpen((value)=>!value);setWorkspaceProfileOpen(false);}} onToggleProfile={()=>{setWorkspaceProfileOpen((value)=>!value);setWorkspaceUpdatesOpen(false);}} onOpenProfile={()=>{setWorkspaceProfileOpen(false);setScreen("profile");}} onSignOut={onSignOut}/>}>
      <section className="studio-dashboard">
        <div className="studio-heading"><div><span className="studio-kicker">{hasCustomDashboard ? "PRIVATE DASHBOARD · " + (inboxPackage?.metadata?.name || "WEBSITE MANAGEMENT").toUpperCase() : "PRIVATE INBOX"}</span><h1>{hasCustomDashboard ? ownerDashboard.title : "Unified Responses Inbox"}</h1><p>{hasCustomDashboard ? ownerDashboard.description : "Manage structured form submissions and legacy enquiries for " + inboxSite.name + "."}</p></div></div>
        <div><button type="button" className="studio-secondary" disabled={inboxLoading} onClick={()=>void openEnquiries(inboxSite)}>Refresh responses</button>{!inboxLoading&&!error&&Number.isSafeInteger(enquiryCounts[inboxSite.id])&&enquiryCounts[inboxSite.id]>enquiries.length+structuredSubmissions.length&&<p role="status">Showing {enquiries.length+structuredSubmissions.length} of {enquiryCounts[inboxSite.id]} responses. Older records are not loaded in this view.</p>}</div>
        {!inboxLoading && !error && <div className="mv-owner-dashboard-stats" aria-label="Dashboard summary"><article><span>Total responses</span><strong>{enquiryCounts[inboxSite.id]??"—"}</strong></article><article><span>Loaded form responses</span><strong>{structuredSubmissions.length}</strong></article><article><span>Website status</span><strong>{inboxSite.status === "published" ? "Published" : "Draft"}</strong></article></div>}
        <section className="dimw-unified-inbox" aria-labelledby="dimw-unified-inbox-title">
          <div className="dimw-unified-inbox__heading"><div><span className="studio-kicker">STRUCTURED FORM DATA</span><h2 id="dimw-unified-inbox-title">Universal Form Responses</h2><p>Answers are stored separately by field and are visible only to this website owner.</p></div></div>
          <div className="dimw-unified-inbox__tools">
            <label>Search all responses<input type="search" value={enquirySearch} onChange={event => setEnquirySearch(event.target.value)} placeholder="Search names, contact details or answers"/></label>
            <label>Response status<select value={submissionStatusFilter} onChange={event => setSubmissionStatusFilter(event.target.value)}><option value="all">All statuses</option><option value="unread">Unread</option><option value="read">Read</option><option value="archived">Archived</option></select></label>
          </div>
          {inboxLoading ? <StudioLoadingSkeleton variant="rows" count={2}/> : error ? null : visibleStructuredSubmissions.length ? <div className="dimw-unified-inbox__list">
            {visibleStructuredSubmissions.map(item => {
              const summary = item.summary_snapshot || {};
              return <article className="dimw-unified-response-card" key={item.id}>
                <div className="dimw-unified-response-card__top">
                  <div><strong>{summary.senderName || "Website visitor"}</strong><span>{item.form_title_snapshot || item.form_id}</span></div>
                  <div className="dimw-unified-response-card__meta"><time dateTime={item.submitted_at}>{new Date(item.submitted_at).toLocaleString()}</time><span className={"dimw-response-status is-" + item.status}>{item.status}</span></div>
                </div>
                {summary.subjectLine && <p className="dimw-unified-response-card__subject">{summary.subjectLine}</p>}
                <dl className="dimw-unified-response-card__answers">
                  {(item.answers_snapshot || []).map(answer => <div key={answer.fieldId}><dt>{answer.labelSnapshot || answer.fieldId}</dt><dd>{answer.displayValue || answer.value || "—"}</dd></div>)}
                </dl>
                <div className="dimw-unified-response-card__footer">
                  <div>{summary.senderEmail && <a href={"mailto:" + summary.senderEmail}>{summary.senderEmail}</a>}{summary.senderPhone && <a href={"tel:" + summary.senderPhone}>{summary.senderPhone}</a>}</div>
                  <div className="dimw-unified-response-card__actions">
                    {item.status === "unread" && <button className="studio-secondary" type="button" onClick={() => void updateStructuredSubmissionStatus(item,"read")}>Mark read</button>}
                    {item.status !== "archived" ? <button className="studio-secondary" type="button" onClick={() => void updateStructuredSubmissionStatus(item,"archived")}>Archive</button> : <button className="studio-secondary" type="button" onClick={() => void updateStructuredSubmissionStatus(item,"unread")}>Restore</button>}
                  </div>
                </div>
                {item.retention_anchor_pending && <p className="dimw-unified-response-card__retention">Retention anchor needs follow-up before an automatic expiry can be calculated.</p>}
              </article>;
            })}
          </div> : structuredSubmissions.length ? <div className="studio-empty"><h3>No matching form responses</h3><p>Change the search or response-status filter.</p></div> : <div className="studio-empty"><h3>No Universal Form responses yet</h3><p>New structured form submissions will appear here after a visitor sends a published form.</p></div>}
        </section>
        {hasCustomDashboard && !inboxLoading && !error && enquiries.length > 0 && <div className="mv-enquiry-tools" aria-label="Filter customer enquiries">
          <label className="mv-enquiry-search">Search enquiries<input type="search" value={enquirySearch} onChange={(event) => setEnquirySearch(event.target.value)} placeholder="Name, email, phone or details"/></label>
          {filterField && <label>{filterField.label}<select value={enquiryTypeFilter} onChange={(event) => setEnquiryTypeFilter(event.target.value)}><option value="all">{ownerDashboard.filterAllLabel || "All"}</option>{enquiryTypes.map((type) => <option key={type} value={type}>{type}</option>)}</select></label>}
          <label>Contact details<select value={enquiryContactFilter} onChange={(event) => setEnquiryContactFilter(event.target.value)}><option value="all">All customers</option><option value="with-contact">Has contact details</option><option value="without-contact">Missing contact details</option></select></label>
          <label>Sort by<select value={enquirySort} onChange={(event) => setEnquirySort(event.target.value)}><option value="newest">Newest first</option><option value="oldest">Oldest first</option></select></label>
          {(enquirySearch || enquiryTypeFilter !== "all" || enquiryContactFilter !== "all" || enquirySort !== "newest") && <button className="studio-secondary mv-enquiry-reset" type="button" onClick={() => {setEnquirySearch("");setEnquiryTypeFilter("all");setEnquiryContactFilter("all");setEnquirySort("newest");}}>Reset filters</button>}
        </div>}
        {inboxLoading ? <div className="studio-inbox-loading" role="status" aria-live="polite" aria-label="Loading website enquiries"><StudioLoadingSkeleton variant="rows" count={3}/></div> : error ? <div className="studio-empty studio-inbox-error" role="alert"><h2>Couldn't load enquiries</h2><p>{error}</p><button className="studio-secondary" type="button" onClick={() => void openEnquiries(inboxSite)}>Try again</button></div> : visibleEnquiries.length ? <div className="studio-enquiry-list">
          {visibleEnquiries.map(item=><article className="studio-enquiry-card" key={item.id}>
            <div className="studio-enquiry-meta"><strong>{item.sender_name || "Website visitor"}</strong><time dateTime={item.created_at}>{new Date(item.created_at).toLocaleString()}</time></div>
            {hasCustomDashboard ? <div className="mv-owner-enquiry-details">
              {dashboardFields.map((field) => <div key={field.id} className={field.multiline ? "mv-owner-enquiry-notes" : undefined}><span>{field.label}</span>{field.multiline ? <p>{enquiryValue(item.message, field.messageLabel)}</p> : <strong>{enquiryValue(item.message, field.messageLabel)}</strong>}</div>)}
            </div> : <p>{item.message}</p>}
            <div className="studio-enquiry-contact">{item.sender_email && <a href={"mailto:"+item.sender_email}>{item.sender_email}</a>}{item.sender_phone && <a href={"tel:"+item.sender_phone}>{item.sender_phone}</a>}</div>
          </article>)}
        </div> : enquiries.length > 0 ? <div className="studio-empty mv-enquiry-no-results"><h2>No matching enquiries</h2><p>Try a different search or reset your filters to see every customer request.</p><button className="studio-secondary" type="button" onClick={() => {setEnquirySearch("");setEnquiryTypeFilter("all");setEnquiryContactFilter("all");setEnquirySort("newest");}}>Reset filters</button></div> : <div className="studio-empty"><h2>No enquiries yet</h2><p>{hasCustomDashboard ? "New requests from your published website will appear here." : "Messages submitted through your published website will appear here."}</p></div>}
      </section>
    </StudioRefreshShell>;
  }

  if (["editor-mode","easy-editor"].includes(screen) && CREATIVE_PACKAGES.includes(activeDraft?.packageId)) {
    let valid=false;try{assertRenderedDraft();valid=true;}catch{}
    if(!valid)return <main className="studio-app"><section className="studio-empty"><h1>Reopen your website</h1><p>Your saved website is safe.</p><button className="studio-primary" type="button" onClick={()=>setScreen("sites")}>My Sites</button></section></main>;
    const templatePackage=getSiteStudioTemplate(activeDraft.packageId);
    return <div className="studio-app"><EasyEditingTemplateEditor key={activeDraft.draftId} initialDocument={activeDraft.document} recoveryScope={bioRecoveryScope(user.id,activeDraft.projectId,activeDraft.draftId)} recoveryRevision={activeDraft.revision} recoveredDocument={activeDraft.recovery?.document} recoveryStatus={activeDraft.recovery?.status} manifest={templatePackage.manifest} Renderer={templatePackage.Renderer} templateName={templatePackage.metadata.name} initialAssetUrls={assetUrls} onUploadImage={uploadImage} onSave={saveDocument} onPublish={publish} onExit={exitEditor} onDirtyChange={setEditorDirty}/>{editorDiscardDialog}</div>;
  }

  if (screen === "editor-mode" && activeDraft) return <main className="studio-app av-mode-choice studio-editor-mode-page">
    <header className="studio-nav"><button className="studio-back" type="button" onClick={exitEditor}><ArrowLeft size={16}/> My Sites</button><span className="studio-brand"><Sparkles size={17}/> BRINGMYWEB SITE STUDIO</span><span className="studio-user">{user.email}</span></header>
    <section className="av-mode-choice__content">
      <span className="studio-kicker">YOUR WEBSITE · {getSiteStudioTemplate(activeDraft.packageId)?.metadata.name || "SITE STUDIO"}</span>
      <h1>Easy Editing is the active editor</h1>
      <p>We are concentrating on making one editing experience reliable across every template. Your website draft and its content remain unchanged.</p>
      <div className="av-mode-choice__grid">
        <article className="av-mode-choice__card is-easy">
          <span className="av-mode-choice__eyebrow">ACTIVE · BEGINNER FRIENDLY</span><h2>Easy Editing</h2>
          <p>Tap an element in your website preview to edit it, or use Stack to navigate and edit its sections in one movable panel.</p>
          <button className="studio-primary" type="button" onClick={()=>setScreen("easy-editor")}>Open Easy Editing <ArrowRight size={16}/></button>
        </article>
      </div>
      <p className="studio-mode-pause-note" role="status">Simple, Advanced and Professional Editing are temporarily paused while Easy Editing is completed. Their source code and existing website drafts are being preserved.</p>
    </section>
  </main>;

  // Legacy editing routes remain in the source tree for compatibility, but are
  // deliberately inaccessible while Easy Editing is the only active editor.
  if (["editor", "advanced-editor", "professional-editor"].includes(screen)) return <main className="studio-app studio-state">
    <section className="studio-empty" role="status">
      <h1>This editing mode is temporarily paused</h1>
      <p>Your website and saved content are safe. Easy Editing is the only active editing experience during the current completion phase.</p>
      {activeDraft
        ? <button className="studio-primary" type="button" onClick={() => setScreen("easy-editor")}>Continue with Easy Editing <ArrowRight size={16}/></button>
        : <button className="studio-primary" type="button" onClick={() => setScreen("sites")}>Return to My Sites <ArrowRight size={16}/></button>}
    </section>
  </main>;

  if (screen === "advanced-editor" && activeDraft) {
    const templatePackage = getSiteStudioTemplate(activeDraft.packageId);
    if (!templatePackage?.manifest || typeof templatePackage.Renderer !== "function") {
      return <main className="studio-app"><section className="studio-empty" role="alert">
        <h2>This template is not ready for Advanced Editing</h2>
        <p>The selected draft references a template package that is not registered in this release. Your draft is safe and unchanged.</p>
        <button className="studio-primary" type="button" onClick={() => setScreen("editor-mode")}>Return to editing options</button>
        <button className="studio-secondary" type="button" onClick={() => setScreen("editor")}>Open Simple Editing</button>
      </section></main>;
    }
    return <div className="studio-app">
      <AdvancedEditorErrorBoundary onRecover={() => setScreen("editor-mode")}>
        <Suspense fallback={<StudioLoadingState title="Opening Advanced Editing" description="Preparing your editing workspace…"/>}>
        <AdvancedVisualEditor
          initialDocument={activeDraft.document}
          manifest={templatePackage.manifest}
          Renderer={templatePackage.Renderer}
          templateName={templatePackage.metadata.name}
          initialAssetUrls={assetUrls}
          onUploadImage={uploadImage}
          onSave={saveDocument}
          onPublish={publish}
          onExit={exitEditor}
          onDirtyChange={setEditorDirty}
        />
        </Suspense>
      </AdvancedEditorErrorBoundary>
      {editorDiscardDialog}
      {busy && <div className="studio-toast bmw-editor-toast" role="status">Working…</div>}
      {notice && <div className="studio-toast bmw-editor-toast" role="status">{notice}</div>}
      {error && <div className="studio-toast studio-toast--error bmw-editor-toast" role="alert">{error}</div>}
    </div>;
  }

  if (screen === "professional-editor" && activeDraft) {
    const templatePackage = getSiteStudioTemplate(activeDraft.packageId);
    if (!templatePackage?.manifest || typeof templatePackage.Renderer !== "function") {
      return <main className="studio-app"><section className="studio-empty" role="alert">
        <h2>This template is not ready for Professional Editing</h2>
        <p>The selected draft references a template package that is not registered in this release. Your draft is safe and unchanged.</p>
        <button className="studio-primary" type="button" onClick={() => setScreen("editor-mode")}>Return to editing options</button>
      </section></main>;
    }
    return <div className="studio-app">
      <Suspense fallback={<StudioLoadingState title="Opening Professional Editor" description="Preparing your editing workspace…"/>}>
      <ProfessionalEditorWorkspace
        initialDocument={activeDraft.document}
        initialRevision={activeDraft.revision}
        draftId={activeDraft.draftId}
        manifest={templatePackage.manifest}
        Renderer={templatePackage.Renderer}
        templateName={templatePackage.metadata.name}
        initialAssetUrls={assetUrls}
        onSave={saveDocument}
        onPublish={publish}
        onDirtyChange={setEditorDirty}
        onExit={() => requestEditorExit("editor-mode")}
      />
      </Suspense>
      {editorDiscardDialog}
      {busy && <div className="studio-toast bmw-editor-toast" role="status">Working…</div>}
      {notice && <div className="studio-toast bmw-editor-toast" role="status">{notice}</div>}
      {error && <div className="studio-toast studio-toast--error bmw-editor-toast" role="alert">{error}</div>}
    </div>;
  }

  if (screen === "easy-editor" && activeDraft) {
    const templatePackage = getSiteStudioTemplate(activeDraft.packageId);
    if (!templatePackage?.manifest || typeof templatePackage.Renderer !== "function") {
      return <main className="studio-app"><section className="studio-empty" role="alert">
        <h2>This template is not ready for Easy Editing</h2>
        <p>Your website draft is safe. This template needs a compatible editable blueprint before it can use the universal Easy Editing experience.</p>
        <button className="studio-secondary" type="button" onClick={() => setScreen("editor-mode")}>Return to editing options</button>
      </section></main>;
    }
    return <div className="studio-app">
        <EasyEditingTemplateEditor
          initialDocument={activeDraft.document}
          manifest={templatePackage.manifest}
          Renderer={templatePackage.Renderer}
          templateName={templatePackage.metadata.name}
          initialAssetUrls={assetUrls}
          onUploadImage={uploadImage}
          onSave={saveDocument}
          onPublish={publish}
          onExit={() => requestEditorExit("editor-mode")}
          onDirtyChange={setEditorDirty}
        />
      {editorDiscardDialog}
      {busy && <div className="studio-toast bmw-editor-toast" role="status">Working…</div>}
      {notice && <div className="studio-toast bmw-editor-toast" role="status">{notice}</div>}
      {error && <div className="studio-toast studio-toast--error bmw-editor-toast" role="alert">{error}</div>}
    </div>;
  }

  if (screen === "editor" && activeDraft) return <div className="studio-app">
    <header className="studio-nav"><button className="studio-back" type="button" onClick={exitEditor}><ArrowLeft size={16}/> My Sites</button><span className="studio-brand"><Sparkles size={17}/> BRINGMYWEB</span><span className="studio-user">{user.email}</span></header>
    {(() => { const TemplateEditor = getSiteStudioTemplate(activeDraft.packageId)?.Editor; return TemplateEditor ? <TemplateEditor
      initialDocument={activeDraft.document}
      initialRevision={activeDraft.revision}
      manifest={getSiteStudioTemplate(activeDraft.packageId)?.manifest}
      Renderer={getSiteStudioTemplate(activeDraft.packageId)?.Renderer}
      templateName={getSiteStudioTemplate(activeDraft.packageId)?.metadata.name}
      initialAssetUrls={assetUrls}
      onUploadImage={uploadImage}
      onSave={saveDocument}
      onPublish={publish}
      onExit={exitEditor}
      onDirtyChange={setEditorDirty}
    /> : <div className="studio-alert">This template editor is not installed.</div>; })()}
    {editorDiscardDialog}
      {busy && <div className="studio-toast bmw-editor-toast" role="status">Working…</div>}
    {notice && <div className="studio-toast bmw-editor-toast" role="status">{notice}</div>}
    {error && <div className="studio-toast studio-toast--error bmw-editor-toast" role="alert">{error}</div>}
  </div>;

  return <StudioRefreshShell className="studio-my-sites-shell studio-everyday-flow-shell" activeScreen="sites" breadcrumb="My workspace" onNavigate={setScreen} onSignOut={onSignOut}  search={(sites.length>0||siteSearch||loading)?<div className="studio-workspace-search studio-reference-search"><Search size={17}/><input aria-label="Search your sites by name or link" type="search" placeholder="Search websites" value={siteSearch} onChange={(event)=>setSiteSearch(event.target.value)}/>{siteSearch && <button type="button" aria-label="Clear site search" onClick={()=>setSiteSearch("")}><X size={15}/></button>}</div>:null} actions={<StudioWorkspaceAccountMenu email={user.email} {...accountRefundProps} error={error} notice={notice} updatesOpen={workspaceUpdatesOpen} profileOpen={workspaceProfileOpen} onToggleUpdates={()=>{setWorkspaceUpdatesOpen((value)=>!value);setWorkspaceProfileOpen(false);}} onToggleProfile={()=>{setWorkspaceProfileOpen((value)=>!value);setWorkspaceUpdatesOpen(false);}} onOpenProfile={()=>{setWorkspaceProfileOpen(false);setScreen("profile");}} onSignOut={onSignOut}/>} >
    
    
      
      
        {websiteAction?.kind==="delete-draft"&&LEGAL_ACCEPTANCE_PREVIEW&&<SiteDeletionDialog key={websiteAction.site.id} client={supabase} site={websiteAction.site} busy={busy} onCancel={()=>{if(!websiteActionLock.current)setWebsiteAction(null);}} onConfirm={confirmDraftDeletion} onMakePrivate={unpublish} onBilling={()=>{if(!websiteActionLock.current){setWebsiteAction(null);setScreen("billing");}}} onSupport={CUSTOMER_SUPPORT_ENABLED?site=>{if(!websiteActionLock.current){setWebsiteAction(null);setSupportProjectId(site.id);setSupportInitialKind("message");setScreen("help");}}:undefined}/>}
        {websiteAction && websiteAction.kind !== "plan-switch" && websiteAction.kind!=="delete-draft" && <WebsiteActionDialog key={websiteAction.kind + ":" + websiteAction.site.id} action={websiteAction} busy={busy} onCancel={()=>{if (!websiteActionLock.current) setWebsiteAction(null);}} onConfirm={confirmWebsiteAction}/>}
        <section className="studio-dashboard studio-dashboard-v2 studio-reference-dashboard studio-my-sites-page">
          {loading && sites.length === 0 ? <div className="studio-dashboard-loading" role="status" aria-live="polite" aria-label="Loading your websites"><StudioLoadingSkeleton variant="dashboard" count={3}/></div> : <>
          <SiteTrialReminderPanel onUpgrade={() => setScreen("billing")}/>
          <StudioSitesOverview listUnavailable={Boolean(error)&&sites.length===0} sites={sites} totalSites={sites.length} publishedSites={publishedSiteCount} draftSites={draftSiteCount} totalEnquiries={totalEnquiryCount} siteFilter={siteFilter} onFilterChange={setSiteFilter} onBrowseTemplates={()=>setScreen("templates")} busy={busy}/>


          {customerIdentityPreview&&publishedSiteCount>0&&<CustomerDiscovery key={user.id+":discovery"} client={supabase} disabled={busy}/>}
          {publishedUrl && (!LEGAL_ACCEPTANCE_PREVIEW || sites.some(site=>publicationPresentation(site).live&&publishedUrl===window.location.origin+"/site/"+site.slug)) && <section className="studio-published-link studio-reference-published-link" aria-label="Your published website link"><div><span className="studio-kicker">YOUR PUBLIC WEBSITE LINK</span><a href={publishedUrl} target="_blank" rel="noreferrer">{publishedUrl}</a></div><div className="studio-published-actions"><button className="studio-secondary" type="button" onClick={()=>copyPublicLink(publishedUrl.split("/site/").pop())}>Copy link</button><a className="studio-primary" href={publishedUrl} target="_blank" rel="noreferrer">Open website <ExternalLink size={16}/></a></div></section>}

          {sites.length>0&&<div className="studio-reference-list-heading studio-my-sites-library-heading">
            <div className="effortless-library-summary"><p role="status">{sortedSites.length} of {sites.length} websites shown{siteFilter !== "all" ? " · " + (siteFilter === "published" ? "Published" : "Not confirmed live") : ""}</p></div>
            <div className="studio-workspace-list-tools studio-reference-list-tools">
              <div className="bmw-library-view" role="group" aria-label="Website layout"><button type="button" aria-label="Grid view" aria-pressed={siteView==="grid"} onClick={()=>setSiteView("grid")}><LayoutGrid size={17}/></button><button type="button" aria-label="List view" aria-pressed={siteView==="list"} onClick={()=>setSiteView("list")}><List size={17}/></button></div>
              <label className="studio-workspace-sort studio-reference-sort"><span>Sort</span><select aria-label="Sort websites" value={siteSort} onChange={(event)=>setSiteSort(event.target.value)}><option value="recent">Recently updated</option><option value="oldest">Oldest updated</option><option value="name">Name A–Z</option></select></label>
              <button className="studio-workspace-refresh studio-reference-refresh" type="button" onClick={()=>void loadSites()} disabled={loading} aria-label="Refresh websites" title="Refresh websites"><RefreshCw size={15}/><span>Refresh</span></button>
            </div>
          </div>}
          {sites.length>0&&error && <div className="studio-alert studio-reference-alert" role="alert">{error} <button className="studio-secondary" type="button" onClick={()=>void loadSites()} disabled={loading}>Try again</button></div>}
          {sites.length ? sortedSites.length ? <div className={"studio-site-grid studio-site-grid-v2 studio-reference-site-grid"+(siteView==="list"?" bmw-library-list":"")}>
            {sortedSites.map(site=><StudioSiteCard key={site.id} site={site} templateName={getSiteStudioTemplate(siteDraftIndex[site.id]?.package_id)?.metadata.name} access={cardStatus.access[site.id]} payment={cardStatus.payments[site.id]} onManage={siteDraftIndex[site.id]?.id?selectedSite=>void openSite(selectedSite,"publish-plans"):undefined} onPaymentHistory={COMMERCIAL_PRICING_PREVIEW&&siteDraftIndex[site.id]?.id?selectedSite=>void openSite(selectedSite,"test-payments"):undefined} onRefreshStatus={()=>void loadSites()} statusLoading={loading} Preview={SiteCardLivePreview} loadPreview={loadSiteThumbnail} previewRevision={previewRevision} busy={busy} enquiryCount={loading||error?null:enquiryCounts[site.id]} onEdit={openSite} onPreview={openPreview} onCopyLink={copyPublicLink} onOpenEnquiries={openEnquiries} showEnquiries={showSiteResponseInbox(siteDraftIndex[site.id],enquiryCounts[site.id])} onUnpublish={unpublish} onRename={renameSite} onDelete={LEGAL_ACCEPTANCE_PREVIEW?requestSiteDeletion:undefined} onBilling={()=>{setFinanceRecoveryRequested(false);setScreen("billing");}} onReport={CUSTOMER_SUPPORT_ENABLED ? (selectedSite) => { setSupportProjectId(selectedSite.id); setSupportInitialKind("message"); setScreen("help"); } : undefined} formatUpdatedAt={formatSiteUpdatedAt}/>)} 
          </div> : <div className="studio-empty studio-workspace-no-results studio-reference-empty"><div className="studio-empty-icon"><Search size={23}/></div><h2>No matching websites</h2><p>Try another name or change the selected status.</p><button className="studio-secondary" type="button" onClick={()=>{setSiteSearch("");setSiteFilter("all");}}>Clear search and filters</button></div> : <div className="studio-empty studio-reference-empty effortless-first-website"><div className="studio-empty-icon"><LayoutDashboard size={28}/></div>{error?<><h2>Website list unavailable</h2><p role="alert">{error}</p><p>Refresh before relying on your saved website list.</p></>:<><h2>Create your first website</h2><p>Choose a design, make it yours and go online when you’re ready.</p><button className="studio-primary effortless-create" type="button" onClick={()=>setScreen("templates")} disabled={busy}><Plus size={18}/> Create website</button></>}<button className="studio-secondary effortless-empty-refresh" type="button" onClick={()=>void loadSites()} disabled={loading}><RefreshCw size={15}/> Refresh websites</button></div>}
          </>}
        </section>
    </StudioRefreshShell>;
}

export { SiteStudioPublicPage, SiteStudioWorkspace };
