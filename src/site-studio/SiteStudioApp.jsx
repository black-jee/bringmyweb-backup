import React, { lazy, Suspense, useEffect, useState } from "react";
import { supabase, SUPABASE_URL } from "../services/supabase/client.js";
import "./site-studio-entry.css";
import { StudioLoadingState } from "./StudioLoadingSkeleton.jsx";
const loadWorkspaceModule = () => import("./SiteStudioWorkspace.jsx");
const LazySiteStudioWorkspace = lazy(() => loadWorkspaceModule().then((module) => ({ default: module.SiteStudioWorkspace })));
const LazySiteStudioPublicPage = lazy(() => loadWorkspaceModule().then((module) => ({ default: module.SiteStudioPublicPage })));
const LazyPublicTemplateGallery = lazy(() => import("./SiteStudioPublicTemplateGallery.jsx"));
const LazyPublicHome = lazy(() => import("./SiteStudioPublicHome.jsx"));
import { getSiteStudioDeploymentAccess } from "./deployment-environment.js";
import { restoreAuthSession } from "./auth/session-restore.js";
import { canAuthenticatedCustomerEnterSiteStudio } from "./auth/site-studio-access.js";
import { getPublicSiteSlug } from "./public-site-route.js";
import SiteStudioAuthExperience from "./auth/SiteStudioAuthExperience.jsx";
import "./site-studio-design-system.css";
import "./site-studio-lavender-refresh.css";
import "./familiar-flow-system.css";
import { AUTH_RETURN_TO_KEY, getOAuthCallbackError, getSafeSiteStudioReturnTo, getSiteStudioAuthMode, isPasswordRecoveryCallback } from "./auth/auth-routing.js";

function SiteStudioLoading({ title = "Opening your workspace", message = "Preparing your secure workspace…" }) {
  return <StudioLoadingState title={title} description={message} variant="cards" count={3}/>;
}
function SiteStudioAccessBlocked({ message, onSignOut }) {
  return <main className="studio-state studio-status-page studio-access-blocked-page"><section className="studio-empty studio-status-card" role="alert">
    <h1>Site Studio access is restricted</h1>
    <p>{message}</p>
    <button className="studio-primary" type="button" onClick={onSignOut}>Sign out</button>
    <a href="/">Back to Company-001</a>
  </section></main>;
}

export default function SiteStudioApp() {
  const pathname = window.location.pathname;
  const isPublicRoute = pathname.startsWith("/site/");
  const isPublicTemplateRoute = pathname === "/templates" || pathname === "/templates/";
  const isPublicHomeRoute = pathname === "/";
  const slug = isPublicRoute ? getPublicSiteSlug(pathname) : "";
  const authMode = getSiteStudioAuthMode(pathname);
  const isAuthRoute = ["/login", "/signup", "/forgot-password", "/reset-password"].includes(pathname);
  const [user, setUser] = useState(null);
  const [authStatus, setAuthStatus] = useState("checking");
  const [accessMessage, setAccessMessage] = useState("");
  const [passwordRecovery, setPasswordRecovery] = useState(() => isPasswordRecoveryCallback(window.location));
  const [callbackNotice, setCallbackNotice] = useState(() => getOAuthCallbackError(window.location.search));
  const authResolutionRef = React.useRef(0);
  const deploymentEnvironment = typeof __VERCEL_ENV__ === "string" ? __VERCEL_ENV__ : "development";
  // Production schema is intentionally gated until the reviewed Site Studio migrations
  // are validated and explicitly applied to Production Supabase.
  const deploymentAccess = getSiteStudioDeploymentAccess({
    deploymentEnvironment,
    supabaseUrl: SUPABASE_URL,
    productionSchemaReady: import.meta.env.VITE_SITE_STUDIO_PRODUCTION_SCHEMA_READY === "true"
  });
  const canOpenSiteStudio = deploymentAccess.allowed;
  // Production auth may be used while the reviewed workspace schema is pending.
  // This path restores/signs in users but never queries profiles or opens workspace data.
  const canUseAuthWhileSchemaPending = deploymentAccess.status === "production-schema-pending";

  // Start downloading the authenticated workspace while Supabase restores the
  // session and verifies the account role. This only fetches the lazy module;
  // rendering and account-scoped requests remain gated behind access verification.
  useEffect(() => {
    if (!canOpenSiteStudio || isPublicRoute || isPublicTemplateRoute || isPublicHomeRoute || isAuthRoute || passwordRecovery) return;
    void loadWorkspaceModule().catch(() => {});
  }, [canOpenSiteStudio, isPublicRoute, isPublicTemplateRoute, isPublicHomeRoute, isAuthRoute, passwordRecovery]);
  useEffect(() => {
    if (!canOpenSiteStudio || isPublicRoute || isPublicTemplateRoute || isPublicHomeRoute || !SUPABASE_URL) return;
    try {
      const origin = new URL(SUPABASE_URL).origin;
      if (!origin.startsWith("https://")) return;
      if (document.head.querySelector('link[rel="preconnect"][href="' + origin + '"]')) return;
      const link = document.createElement("link");
      link.rel = "preconnect";
      link.href = origin;
      link.crossOrigin = "anonymous";
      document.head.appendChild(link);
      const dns = document.createElement("link");
      dns.rel = "dns-prefetch";
      dns.href = origin;
      document.head.appendChild(dns);
    } catch { /* Optional connection warm-up must never block authentication. */ }
  }, [canOpenSiteStudio, isPublicRoute, isPublicTemplateRoute, isPublicHomeRoute]);

  useEffect(() => {
    if ((!canOpenSiteStudio && !canUseAuthWhileSchemaPending) || isPublicRoute || isPublicTemplateRoute || isPublicHomeRoute) return;
    let active = true;
    let recoveryDetected = passwordRecovery;
    let authSubscription = null;

    const resolveAccess = async (nextUser) => {
      const version = ++authResolutionRef.current;
      if (!nextUser) {
        setUser(null);
        setAccessMessage("");
        setAuthStatus("signed-out");
        return;
      }
      setAuthStatus("checking");
      if (!canOpenSiteStudio && canUseAuthWhileSchemaPending) {
        setUser(nextUser);
        setAccessMessage("");
        setAuthStatus("allowed");
        return;
      }
      const profileController = new AbortController();
      const profileTimeout = window.setTimeout(() => profileController.abort(), 12000);
      let profile;
      let profileError;
      try {
        ({ data: profile, error: profileError } = await supabase
          .from("profiles")
          .select("platform_role")
          .eq("id", nextUser.id)
          .maybeSingle()
          .abortSignal(profileController.signal));
      } catch (reason) {
        if (!active || version !== authResolutionRef.current) return;
        setUser(nextUser);
        setAccessMessage(reason?.name === "AbortError"
          ? "Account verification took too long. Check your connection and reload Site Studio."
          : "We could not verify this account's access. Please reload Site Studio or contact support.");
        setAuthStatus("blocked");
        return;
      } finally {
        window.clearTimeout(profileTimeout);
      }
      if (!active || version !== authResolutionRef.current) return;
      if (profileError) {
        setUser(nextUser);
        setAccessMessage(profileError.name === "AbortError"
          ? "Account verification took too long. Check your connection and reload Site Studio."
          : "We could not verify this account's access. Sign out and try again, or contact support.");
        setAuthStatus("blocked");
        return;
      }
      if (!canAuthenticatedCustomerEnterSiteStudio(nextUser, profile)) {
        setUser(nextUser);
        setAccessMessage("This account does not currently have permission to enter Site Studio. Contact the workspace administrator if you believe this is a mistake.");
        setAuthStatus("blocked");
        return;
      }
      setUser(nextUser);
      setAccessMessage("");
      setAuthStatus("allowed");
    };

    // IMPORTANT: resolve the initial session before registering an auth listener.
    // Registering onAuthStateChange while an older supabase-js client is still
    // initializing can deadlock its auth lock, leaving every later SDK request
    // (including the profile and workspace queries) pending indefinitely.
    const subscribeToAuthChanges = () => {
      if (!active || authSubscription) return;
      const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
        if (!active) return;
        if (event === "PASSWORD_RECOVERY") {
          recoveryDetected = true;
          setPasswordRecovery(true);
          setUser(session?.user || null);
          setAuthStatus("recovery");
          return;
        }
        if (!["SIGNED_IN", "SIGNED_OUT", "USER_UPDATED"].includes(event)) return;
        window.setTimeout(() => {
          if (active && !recoveryDetected) void resolveAccess(session?.user || null);
        }, 0);
      });
      authSubscription = listener.subscription;
    };

    restoreAuthSession(() => supabase.auth.getSession(), { timeoutMs: 12000 }).then(({ data, error }) => {
      if (!active) return;
      subscribeToAuthChanges();
      if (recoveryDetected) {
        setUser(data?.session?.user || null);
        setAuthStatus("recovery");
        return;
      }
      if (error) {
        setAccessMessage("We could not restore your sign-in session. Please sign in again.");
        setAuthStatus("signed-out");
        return;
      }
      void resolveAccess(data?.session?.user || null);
    }).catch((reason) => {
      if (!active) return;
      subscribeToAuthChanges();
      if (recoveryDetected) {
        setAuthStatus("recovery");
        return;
      }
      setAccessMessage(reason?.name === "AuthSessionTimeoutError"
        ? "Restoring your sign-in session took too long. Please sign in again."
        : "We could not restore your sign-in session. Please sign in again.");
      setAuthStatus("signed-out");
    });

    return () => {
      active = false;
      authResolutionRef.current += 1;
      authSubscription?.unsubscribe();
    };
  }, [canOpenSiteStudio, canUseAuthWhileSchemaPending, isPublicRoute, isPublicTemplateRoute, isPublicHomeRoute, passwordRecovery]);

  useEffect(() => {
    if (!callbackNotice) return;
    const url = new URL(window.location.href);
    ["error", "error_code", "error_description"].forEach((key) => url.searchParams.delete(key));
    window.history.replaceState({}, document.title, url.pathname + url.search + url.hash);
  }, [callbackNotice]);

  useEffect(() => {
    if (authStatus !== "allowed" || passwordRecovery) return;
    let stored = "";
    try {
      stored = window.sessionStorage.getItem(AUTH_RETURN_TO_KEY) || "";
      if (stored) window.sessionStorage.removeItem(AUTH_RETURN_TO_KEY);
    } catch { /* Optional return target. */ }
    const queryTarget = new URLSearchParams(window.location.search).get("next");
    if (!isAuthRoute && !stored && !queryTarget) return;
    const destination = getSafeSiteStudioReturnTo(stored || queryTarget, window.location.origin);
    const current = window.location.pathname + window.location.search + window.location.hash;
    if (current !== destination) window.location.replace(destination);
  }, [authStatus, passwordRecovery, isAuthRoute]);

  if (isPublicHomeRoute) return <Suspense fallback={<SiteStudioLoading title="Loading Bring My Web" message="Preparing the website…"/>}><LazyPublicHome/></Suspense>;
  if (isPublicTemplateRoute) return <Suspense fallback={<SiteStudioLoading title="Loading templates" message="Preparing public template previews…"/>}><LazyPublicTemplateGallery/></Suspense>;
  // When a visitor enters /studio directly, offer sign-in instead of showing
  // the schema-pending notice before the auth session has been restored.
  if (canUseAuthWhileSchemaPending && authStatus === "checking") {
    return <SiteStudioLoading title="Checking your sign-in" message="Restoring your secure account session…"/>;
  }
  if (canUseAuthWhileSchemaPending && authStatus === "signed-out" && !isAuthRoute) {
    return <SiteStudioAuthExperience mode="signin" notice={accessMessage || callbackNotice}/>;
  }
  // Auth screens and recovery callbacks remain usable before workspace schema
  // installation. The pending gate below still prevents all workspace access.
  if ((canOpenSiteStudio || canUseAuthWhileSchemaPending) && isAuthRoute && (authStatus === "signed-out" || authStatus === "checking" || authStatus === "blocked")) {
    return <SiteStudioAuthExperience mode={authMode} notice={accessMessage || callbackNotice}/>;
  }
  if ((canOpenSiteStudio || canUseAuthWhileSchemaPending) && (authStatus === "recovery" || passwordRecovery)) {
    return <SiteStudioAuthExperience mode="reset" notice={callbackNotice} recoverySession={Boolean(user)}/>;
  }
  if (!canOpenSiteStudio) {
    const productionPending = deploymentAccess.status === "production-schema-pending";
    const title = productionPending ? "Production Site Studio setup pending" : "Site Studio is safely paused";
    const message = productionPending
      ? "This Production deployment is connected to the separate Production Supabase project, but the required Site Studio database schema has not yet been approved and installed. No Site Studio account data will be opened or written until that setup is complete."
      : "This deployment is not connected to its permitted Supabase project. Preview and local development must use Testing001; Production must use its separate Production Supabase project. This deployment is paused because its database target does not match the permitted environment. No Site Studio account data will be opened or written here.";
    return <main className="studio-state studio-status-page studio-deployment-status"><section className="studio-status-card" role="alert"><h1>{title}</h1><p>{message}</p></section></main>;
  }
  if (isPublicRoute) return <Suspense fallback={<StudioLoadingState title="Loading your website" description="Preparing the published website and its content…" variant="public"/>}><LazySiteStudioPublicPage slug={slug}/></Suspense>;
  // A recovery URL can render before Supabase has restored the recovery session.
  // Keep the reset form gated until the callback/session check completes.
  if (passwordRecovery && authStatus === "checking") {
    return <SiteStudioLoading title="Verifying your password reset link" message="Checking your secure recovery session…" />;
  }
  if (authStatus === "recovery" || passwordRecovery) {
    return <SiteStudioAuthExperience mode="reset" notice={callbackNotice} recoverySession={Boolean(user)}/>;
  }
  if (authStatus === "checking") return <SiteStudioLoading title="Opening your workspace" message="Restoring your sign-in session…" />;
  if (authStatus === "blocked") return <SiteStudioAccessBlocked message={accessMessage} onSignOut={() => supabase.auth.signOut()}/>;
  if (authStatus === "signed-out") return <SiteStudioAuthExperience mode={authMode} notice={accessMessage || callbackNotice}/>;
  if (!user) return <StudioLoadingState title="Opening your workspace" description="Your account is verified. Preparing your websites and tools…"/>;
  return <Suspense fallback={<SiteStudioLoading title="Preparing your workspace" message="Preparing your workspace… Loading your websites and tools…" />}><LazySiteStudioWorkspace user={user} onSignOut={()=>supabase.auth.signOut()}/></Suspense>;
}

