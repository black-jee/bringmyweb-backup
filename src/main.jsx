import React, { Component } from "react";
import { createRoot } from "react-dom/client";

class AppErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, errorInfo) {
    console.error("Application failed to render:", error, errorInfo);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <main className="public-entry-error" role="alert">
        <h1>Bring My Web could not open</h1>
        <p>The page encountered an unexpected error while opening.</p>
        <p><strong>Details:</strong> {this.state.error?.message || "Unknown rendering error"}</p>
        <button type="button" onClick={() => window.location.reload()}>Reload website</button>
      </main>
    );
  }
}

const root = createRoot(document.getElementById("root"));
const isMarketingHomeRoute = window.location.pathname === "/";
const isTemplateGalleryRoute = window.location.pathname === "/templates" || window.location.pathname === "/templates/";
const isPublishedSiteRoute = /^\/site\/[^/]+\/?$/.test(window.location.pathname);
const isBhavishyaDashboardRoute = /^\/bhavishya\/?$/.test(window.location.pathname);
if (isBhavishyaDashboardRoute) {
  document.documentElement.classList.add("bhavishya-route");
  document.body.classList.add("bhavishya-dashboard-route");
}
function preconnectPublicSupabase() {
  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
  if (!supabaseUrl) return;
  try {
    const origin = new URL(supabaseUrl).origin;
    if (!origin.startsWith("https://")) return;
    if (document.head.querySelector('link[rel="preconnect"][href="' + origin + '"]')) return;
    const link = document.createElement("link");
    link.rel = "preconnect";
    link.href = origin;
    link.crossOrigin = "anonymous";
    document.head.appendChild(link);
  } catch {
    // An invalid optional preconnect must never prevent the application from loading.
  }
}

if (isPublishedSiteRoute) {
  document.body.classList.add("public-site-route");
  preconnectPublicSupabase();
}

// Published websites use a dedicated entry chunk. The authenticated dashboard,
// template registry and visual editors are not downloaded by public visitors.
const appModule = (isMarketingHomeRoute
  ? import("./site-studio/BringMyWebLanding.jsx")
  : isTemplateGalleryRoute
    ? import("./site-studio/PublicTemplateGallery.jsx")
    : isPublishedSiteRoute
    ? import("./site-studio/SiteStudioPublicApp.jsx")
    : isBhavishyaDashboardRoute
    ? Promise.all([
        import("./site-studio/bhavishya-dashboard.css"),
        import("./site-studio/BhavishyaDashboardApp.jsx")
      ]).then(([, dashboardModule]) => dashboardModule)
    : import("./site-studio/SiteStudioApp.jsx")
).then(({ default: LoadedApp }) => ({
  default: function App() {
    return (
      <AppErrorBoundary>
        <LoadedApp />
      </AppErrorBoundary>
    );
  }
}));
let publicEntryTimeoutId;
const appLoad = isPublishedSiteRoute
  ? Promise.race([
      appModule,
      new Promise((_, reject) => {
        publicEntryTimeoutId = window.setTimeout(
          () => reject(new Error("Public website application loading timed out.")),
          20000
        );
      })
    ])
  : appModule;

appLoad
  .then(({ default: App }) => root.render(<App />))
  .catch((error) => {
    console.error("Application module failed to load:", error);
    root.render(
      <main className="public-entry-error" role="alert">
        <h1>Bring My Web could not load</h1>
        <p>Please check your connection and refresh the page.</p>
        <p><strong>Details:</strong> {error?.message || "The application module could not be loaded."}</p>
        <button type="button" onClick={() => window.location.reload()}>Try again</button>
      </main>
    );
  })
  .finally(() => window.clearTimeout(publicEntryTimeoutId));
