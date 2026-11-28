import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const proposal = await readFile(new URL("../../supabase/validation/site_studio_public_reviews_proposal.sql", import.meta.url), "utf8");
const publicApp = await readFile(new URL("../../src/site-studio/SiteStudioPublicApp.jsx", import.meta.url), "utf8");
const publicReviews = await readFile(new URL("../../src/site-studio/SitePublicReviews.jsx", import.meta.url), "utf8");
const dashboard = await readFile(new URL("../../src/site-studio/BhavishyaDashboardApp.jsx", import.meta.url), "utf8");

test("public reviews are pending by default and only approved reviews are exposed publicly", () => {
  assert.match(proposal, /status text not null default 'pending'/);
  assert.match(proposal, /review\.status = 'approved'/);
  assert.match(proposal, /author_email text not null/);
  assert.match(proposal, /author_email/);
  assert.match(proposal, /grant execute on function public\.submit_site_review\(text,text,text,integer,text\) to anon, authenticated/);
  assert.match(proposal, /grant execute on function public\.list_public_site_reviews\(text,integer\) to anon, authenticated/);
  assert.match(proposal, /private\.is_platform_owner_aal2\(\)/);
  assert.match(proposal, /moderate_site_customer_review/);
  assert.match(proposal, /p_status not in \('approved','rejected'\)/);
  assert.match(proposal, /request_count < 5/);
});

test("published websites expose the approval-first review form behind a Preview flag", () => {
  assert.match(publicApp, /VITE_SITE_PUBLIC_REVIEWS_ENABLED === "true"/);
  assert.match(publicApp, /list_public_site_reviews/);
  assert.match(publicApp, /submit_site_review/);
  assert.match(publicReviews, /function SitePublicReviews/);
  assert.match(publicReviews, /Your review stays private until approved/);
  assert.match(publicApp, /SitePublicReviews onSubmitReview/);
  assert.match(publicApp, /if \(PUBLIC_REVIEWS_ENABLED\) \{/);
  assert.doesNotMatch(publicApp, /PUBLIC_REVIEWS_ENABLED && packageId/);
});

test("BHAVISHYA review moderation remains owner-only and the demo dashboard is absent", () => {
  assert.match(dashboard, /list_site_customer_reviews/);
  assert.match(dashboard, /moderate_site_customer_review/);
  assert.match(dashboard, /Approve &amp; publish/);
  assert.match(dashboard, /profile\?\.platform_role !== "owner"/);
  assert.doesNotMatch(dashboard, /SAMPLE REVIEWS|do not publish real reviews|BhavishyaDemoWorkspace|demoMode|Explore a sample dashboard/);
});
