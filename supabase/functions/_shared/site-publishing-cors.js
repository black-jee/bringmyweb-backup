// Exact retained Preview origins plus the BringMyWeb Backup Vercel project only.
// Production domains and unrelated Vercel projects are intentionally excluded.
export const SITE_PUBLISHING_PREVIEW_ORIGINS = Object.freeze([
  "https://bringmyweb-razorpay-test.onrender.com",
  "https://bringmyweb-unified-platform-preview.onrender.com",
]);

const allowedOrigins = new Set(SITE_PUBLISHING_PREVIEW_ORIGINS);
const isBringMyWebVercelPreview = (origin) => {
  try {
    const url = new URL(origin);
    return url.protocol === "https:" && !url.port && (
      /^bringmyweb-[a-z0-9]{9}-bhavishyacodzs-projects\\.vercel\\.app$/.test(url.hostname) ||
      /^bringmyweb-git-feature-payment-m-[a-z0-9]{6}-bhavishyacodzs-projects\\.vercel\\.app$/.test(url.hostname) ||
      /^bringmyweb-backup(?:-[a-z0-9-]+)?-black-jee\\.vercel\\.app$/.test(url.hostname)
    );
  } catch {
    return false;
  }
};

export function isAllowedSitePublishingOrigin(origin) {
  return !origin || allowedOrigins.has(origin) || isBringMyWebVercelPreview(origin);
}

export function getSitePublishingCorsHeaders(origin) {
  const allowedOrigin = origin && (allowedOrigins.has(origin) || isBringMyWebVercelPreview(origin)) ? origin : null;
  return {
    ...(allowedOrigin ? { "Access-Control-Allow-Origin": allowedOrigin } : {}),
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}
