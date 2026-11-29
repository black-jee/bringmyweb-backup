// Stable Production aliases, the Backup project's own Preview deployments,
// and the two retained legacy Preview origins. Never allow unrelated projects.
export const SITE_PUBLISHING_ALLOWED_ORIGINS = Object.freeze([
  "https://bringmyweb-backup.vercel.app",
  "https://bringmyweb-backup-black-jee.vercel.app",
  "https://bringmyweb-razorpay-test.onrender.com",
  "https://bringmyweb-unified-platform-preview.onrender.com",
  // Temporary Render Static Site while the Vercel usage limit recovers.
  "https://bringmyweb-backup.onrender.com",
]);

const allowedOrigins = new Set(SITE_PUBLISHING_ALLOWED_ORIGINS);
const isBringMyWebVercelDeployment = (origin) => {
  try {
    const url = new URL(origin);
    return url.protocol === "https:" && !url.port && (
      /^bringmyweb-[a-z0-9]{9}-bhavishyacodzs-projects\.vercel\.app$/.test(url.hostname) ||
      /^bringmyweb-git-feature-payment-m-[a-z0-9]{6}-bhavishyacodzs-projects\.vercel\.app$/.test(url.hostname) ||
      /^bringmyweb-backup(?:-[a-z0-9-]+)?-black-jee\.vercel\.app$/.test(url.hostname)
    );
  } catch {
    return false;
  }
};

export function isAllowedSitePublishingOrigin(origin) {
  return !origin || allowedOrigins.has(origin) || isBringMyWebVercelDeployment(origin);
}

export function getSitePublishingCorsHeaders(origin) {
  const allowedOrigin = origin && (allowedOrigins.has(origin) || isBringMyWebVercelDeployment(origin)) ? origin : null;
  return {
    ...(allowedOrigin ? { "Access-Control-Allow-Origin": allowedOrigin } : {}),
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}
