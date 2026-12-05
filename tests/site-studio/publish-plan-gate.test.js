import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const entitlement = await readFile(new URL("../../src/site-studio/entitlement-ui.js", import.meta.url), "utf8");
const workspace = await readFile(
  new URL("../../src/site-studio/SiteStudioWorkspace.jsx", import.meta.url),
  "utf8",
);

test("every editor Publish callback is routed through the shared plan-selection gate", () => {
  const publishStart = workspace.indexOf("const publish = async (savedDraft) =>");
  const publishEnd = workspace.indexOf("const startTrialActivation =", publishStart);
  assert.ok(publishStart >= 0 && publishEnd > publishStart, "shared publish handler exists");
  const handler = workspace.slice(publishStart, publishEnd);
  assert.match(handler, /setScreen\("publish-plans"\)/);
  assert.doesNotMatch(handler, /supabase\.rpc\("publish_site_version"/);
  const trialStart = workspace.indexOf("const startTrialActivation =");
  const trialEnd = workspace.indexOf("const startPaidCheckout =", trialStart);
  const trialHandler = workspace.slice(trialStart, trialEnd);
  assert.match(trialHandler, /supabase\.rpc\("publish_site_version"/);
  assert.match(trialHandler, /IS_PRODUCTION_DEPLOYMENT && action === "activate"/);
  assert.match(trialHandler, /supabase\.rpc\("start_site_free_trial"/);
  assert.match(trialHandler, /if \(!action && !paidAccess\)/);
  assert.match(trialHandler, /trialPublishLock\.current = true/);
  assert.match(workspace, /if \(screen === "publish-plans" && activeDraft\)/);
  assert.match(workspace, /onClick=\{\(\) => void startTrialActivation\(\)\}/);
  assert.match(workspace, /trialAction\(trialEntitlement, SITE_TRIAL_ACTIVATION_ENABLED\)/);
  assert.match(entitlement, /enabled&&state\.status==='eligible'&&state\.type==='trial'/);
  assert.match(entitlement, /activeEntitlement\(state,now\)&&state\.type==='trial'/);
  assert.match(workspace, /!SITE_TRIAL_ACTIVATION_ENABLED/);
  assert.match(workspace, /create-site-test-payment-order/);
  assert.match(workspace, /verify-site-test-payment/);
  assert.match(workspace, /Pay securely in Test Mode/);
  assert.match(workspace, /const expectedPaymentMode = productionCheckout \? "live" : "test"/);
  assert.match(workspace, /const expectedKeyPrefix = productionCheckout \? "rzp_live_" : "rzp_test_"/);
  assert.match(workspace, /order\.mode !== expectedPaymentMode/);
  assert.match(workspace, /const liveUpgrade = IS_PRODUCTION_DEPLOYMENT && SITE_PRODUCTION_PAYMENT_LANE_ENABLED/);
  assert.match(workspace, /create-site-live-payment-upgrade-order/);
  assert.match(workspace, /verify-site-live-payment-upgrade/);
  assert.match(workspace, /Razorpay Test Mode credentials or the Testing001 server configuration are missing/);
  assert.match(workspace, /test_payment_lane_not_enabled/);
  assert.match(workspace, /This website is not eligible for Test Mode checkout/);
  assert.doesNotMatch(workspace, /unpublished Preview fixture/);
  assert.doesNotMatch(workspace, /onClick=\{\(\) => explainUnavailablePublishChoice\("(?:trial|paid)"\)\}/);
});

test("all editor surfaces use the same guarded Publish handler", () => {
  const publishProps = workspace.match(/onPublish=\{publish\}/g) || [];
  assert.ok(publishProps.length >= 4, "expected every editor surface to receive shared publish handler");
  assert.match(workspace, /onPublish=\{\(\) => publish\(activeDraft\)\}/);
});

test("plan chooser cannot claim trial or paid publication while activation is disabled", () => {
  assert.match(workspace, /entitlement-status service is not installed or could not be reached/);
  assert.match(workspace, /create-site-test-payment-order/);
  assert.match(workspace, /This is a system-check failure, not a decision that your account has already used its trial/);
  assert.match(workspace, /PUBLISHING_PLANS\.map/);
  assert.match(workspace, /FREE_PUBLISHING_TRIAL/);
});


test("publishing offer states one 24-hour trial website per account and paid second-site/resume", async () => {
  const plans = await readFile(
    new URL("../../supabase/functions/_shared/site-publishing-plans.js", import.meta.url),
    "utf8",
  );
  assert.match(plans, /trialOncePerAccount:\s*true/);
  assert.match(plans, /trialCoversOneWebsitePerAccount:\s*true/);
  assert.match(plans, /trialProjectBindingIsImmutable:\s*true/);
  assert.match(plans, /secondWebsiteRequiresPaidPlan:\s*true/);
  assert.match(plans, /expiredTrialRequiresPaidPlanToResume:\s*true/);
  assert.match(workspace, /Only your first website can use this account's one free trial/);
  assert.match(workspace, /every additional website requires a paid plan/);
  assert.match(workspace, /A second website or resuming after expiry requires a paid plan/);
});

test("publish chooser displays server-verified trial eligibility states and remains fail-closed", () => {
  assert.match(workspace, /get_my_site_publishing_entitlement/);
  assert.match(entitlement, /\['eligible','active','expired','unavailable'\]/);
  assert.match(workspace, /normalizeEntitlement\(data, statusError\)/);
  assert.match(workspace, /confirmedPublication\(data, draft\.projectId\)/);
  assert.match(workspace, /get_my_site_publishing_entitlement", \{p_project_id: draft\.projectId\}/);
  assert.doesNotMatch(workspace, /fallbackExpiry/);
  assert.match(workspace, /Trial eligible/);
  assert.match(workspace, /Trial active/);
  assert.match(workspace, /Trial expired/);
  assert.match(workspace, /Trial unavailable/);
  assert.match(workspace, /onClick=\{\(\) => void startTrialActivation\(\)\}/);
  assert.match(workspace, /trialAction\(trialEntitlement, SITE_TRIAL_ACTIVATION_ENABLED\)/);
  assert.match(entitlement, /enabled&&state\.status==='eligible'&&state\.type==='trial'/);
  assert.match(entitlement, /activeEntitlement\(state,now\)&&state\.type==='trial'/);
  assert.match(workspace, /!SITE_TRIAL_ACTIVATION_ENABLED/);
  assert.match(workspace, /Trial activation not released yet/);
  assert.match(workspace, /site_publishing_entitlements_not_released/);
  assert.match(workspace, /VITE_SITE_PUBLIC_ENTITLEMENT_ENFORCEMENT_ENABLED/);
  assert.match(workspace, /VITE_SITE_STUDIO_PRIVATE_ASSET_DELIVERY/);
  assert.match(workspace, /Publishing entitlement checks and activation are not enabled in this environment/);
});

test("Razorpay checkout and verification require Test Mode and every release approval", async () => {
  for (const path of ["../../supabase/functions/create-site-publishing-order/index.ts", "../../supabase/functions/verify-site-publishing-payment/index.ts"]) {
    const source = await readFile(new URL(path, import.meta.url), "utf8");
    assert.match(source, /RAZORPAY_MODE"\)\s*!==\s*"test"/);
    assert.match(source, /DIMW_BILLING_ADULT_REPRESENTATIVE_VERIFIED/);
    assert.match(source, /DIMW_BILLING_PUBLIC_ENTITLEMENT_RELEASED/);
  }
});

test("Razorpay Edge Functions allow only the named Vercel Preview deployment pattern", async () => {
  const cors = await import("../../supabase/functions/_shared/site-publishing-cors.js");
  const preview = "https://bringmyweb-5ihoka15p-bhavishyacodzs-projects.vercel.app";
  assert.equal(cors.isAllowedSitePublishingOrigin(preview), true);
  assert.equal(cors.getSitePublishingCorsHeaders(preview)["Access-Control-Allow-Origin"], preview);
  assert.equal(cors.isAllowedSitePublishingOrigin("https://bringmyweb-evil.vercel.app"), false);
  assert.equal(cors.isAllowedSitePublishingOrigin("https://bringmyweb-abc123456-bhavishyacodzs-projects.vercel.app:8443"), false);
});
