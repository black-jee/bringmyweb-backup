import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (path) => readFile(new URL("../../" + path, import.meta.url), "utf8");

test("template gallery offers a guided Template on Demand request", async () => {
  const gallery = await read("src/site-studio/refresh/StudioTemplateGalleryControls.jsx");
  const form = await read("src/site-studio/refresh/TemplateOnDemandRequest.jsx");
  const styles = await read("src/site-studio/refresh/template-on-demand.css");
  assert.match(gallery, /VITE_SITE_TEMPLATE_ON_DEMAND_ENABLED === "true"/);
  assert.match(gallery, /TEMPLATE_ON_DEMAND_ENABLED \? <section className="tod-gallery-cta"/);
  assert.match(gallery, /TEMPLATE_ON_DEMAND_ENABLED && requestOpen/);
  assert.match(gallery, /Can’t find the right template/);
  assert.match(gallery, /Request a custom template/);
  assert.match(form, /free 30-minute consultation/);
  assert.match(form, /Any day/);
  assert.match(form, /All time \/ Flexible/);
  assert.match(form, /Morning/);
  assert.match(form, /Afternoon/);
  assert.match(form, /Evening/);
  assert.match(form, /preferred_days: days/);
  assert.match(form, /preferred_time_windows: times/);
  assert.match(form, /contact_preference: contactPreference/);
  assert.match(form, /supabase\.functions\.invoke\("request-consultation"/);
  assert.match(form, /not confirmed yet/);
  assert.match(styles, /@media\(max-width:600px\)/);
});

test("consultation intake validates and stores Template on Demand preferences", async () => {
  const edge = await read("supabase/functions/request-consultation/index.ts");
  const config = await read("supabase/config.toml");
  const proposal = await read("supabase/migrations/20261126201544_template_on_demand_consultation.sql");
  assert.match(edge, /request_kind === "template-on-demand"/);
  assert.match(edge, /allowedDays/);
  assert.match(edge, /custom-template/);
  assert.match(edge, /hashRateLimitIdentifier/);
  // Guard against double-escaped regexes in the deployed Edge Function source.
  assert.ok(edge.includes(String.raw`const validEmail = (value: string) => value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);`));
  assert.ok(edge.includes(String.raw`phone.replace(/\D/g, "")`));
  assert.match(edge, /rate_limit_pepper_missing_or_invalid/);
  assert.match(edge, /bringmyweb-git-bhavishya-dashboa-897c66-bhavishyacodzs-projects\.vercel\.app/);
  assert.match(edge, /allowedTimeWindows/);
  assert.match(edge, /preferred_days, preferred_time_windows/);
  assert.match(edge, /contact_preference/);
  assert.match(edge, /consultation_duration_minutes/);
  assert.doesNotMatch(edge, /ALLOWED_ORIGINS/, "consultation uses its reviewed fixed origin allowlist");
  assert.match(edge, /if \(!origin\) return true/, "originless server-to-server requests remain supported");
  assert.match(edge, /isBringMyWebPreviewOrigin/);
  assert.match(edge, /bhavishyacodzs-projects\\.vercel\\.app/);
  assert.match(edge, /new Intl\.DateTimeFormat\("en-US", \{ timeZone: timezone \}\)/);
  assert.match(edge, /!validTimezone/);
  assert.match(config, /\[functions\.request-consultation\]\s*verify_jwt = false/);
  assert.match(proposal, /preferred_days text\[\]/);
  assert.match(proposal, /preferred_time_windows text\[\]/);
  assert.match(proposal, /template_in_progress/);
  assert.match(proposal, /consultation_duration_minutes = 30/);
  assert.match(proposal, /confirmed_call_at timestamptz/);
  assert.match(proposal, /grant update \(status, confirmed_call_at\)/);
  assert.match(proposal, /consultation_requests_template_availability_exclusive/);
});

test("BHAVISHYA owner dashboard receives and manages private template requests", async () => {
  const app = await read("src/site-studio/BhavishyaDashboardApp.jsx");
  const panel = await read("src/site-studio/TemplateRequestsPanel.jsx");
  const css = await read("src/site-studio/bhavishya-dashboard.css");
  assert.match(app, /TemplateRequestsPanel/);
  assert.match(app, /dashboardView === "template-requests"/);
  assert.match(app, /notificationCounts\.templateRequests/);
  assert.match(app, /Open template requests/);
  assert.match(app, /VITE_SITE_TEMPLATE_ON_DEMAND_ENABLED === "true"/);
  assert.match(app, /if \(TEMPLATE_ON_DEMAND_ENABLED\) \{/);
  assert.match(app, /dashboardView === "template-requests" && TEMPLATE_ON_DEMAND_ENABLED/);
  assert.match(app, /request_kind", "template-on-demand"/);
  assert.match(panel, /consultation_requests/);
  assert.match(panel, /Manual confirmation/);
  assert.match(panel, /Call scheduled/);
  assert.match(panel, /Added to gallery/);
  assert.match(panel, /confirmed_call_at/);
  assert.match(panel, /Confirm call time/);
  assert.match(panel, /Automatically refreshes every 30 seconds/);
  assert.match(css, /\.bhavishya-template-request-card/);
});
