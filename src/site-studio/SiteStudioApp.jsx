import React, { lazy, Suspense, useEffect, useState } from "react";
import { supabase, SUPABASE_URL } from "../services/supabase/client.js";
import "./site-studio-entry.css";
import { StudioLoadingState } from "./StudioLoadingSkeleton.jsx";
const loadWorkspaceModule = () => import("./SiteStudioWorkspace.jsx");
const LazySiteStudioWorkspace = lazy(() => loadWorkspaceModule().then((module) => ({ default: module.SiteStudioWorkspace })));
const LazySiteStudioPublicPage = lazy(() => loadWorkspaceModule().then((module) => ({ default: module.SiteStudioPublicPage })));
import { getSiteStudioDeploymentAccess } from "./deployment-environment.js";
import {captureAffiliateReferral,readAffiliateReferral,clearAffiliateReferral,createAffiliateClient} from "./affiliate/affiliate-client.js";
const AFFILIATE_ENABLED=import.meta.env.VITE_SITE_AFFILIATE_ENABLED==="true";
import { restoreAuthSession } from "./auth/session-restore.js";
import { canPlatformOwnerEnterSiteStudio } from "./auth/site-studio-access.js";
import { getPublicSiteSlug } from "./public-site-route.js";
import SiteStudioAuthExperience from "./auth/SiteStudioAuthExperience.jsx";
import { canShowLegalDraft } from "./legal/legal-release.js";
const LazyLegalDraftCentre = lazy(() => import("./legal/LegalDraftCentre.jsx"));
import {isCommercialReviewRoute} from "./commercial/commercial-review.js";
const LazyCommercialReview=lazy(()=>import("./commercial/CommercialReview.jsx"));
const LazyLegalOperator = lazy(() => import("./legal/LegalOperator.jsx"));
import { isLegalOperatorPreviewRoute } from "./legal/operator-client.js";
import "./site-studio-design-system.css";
import "./site-studio-lavender-refresh.css";
import "./familiar-flow-system.css";
import { AUTH_RETURN_TO_KEY, getOAuthCallbackError, getSafeSiteStudioReturnTo, getSiteStudioAuthMode, isPasswordRecoveryCallback, getRecoveryCallbackAccessToken } from "./auth/auth-routing.js";

const BusinessHome = lazy(() => import("./commercial/BusinessHome.jsx"));
import {readFeaturedReleaseRows} from "./commercial/landing-featured-templates.js";

function SiteStudioLoading({ title = "Opening your workspace", message = "Preparing your secure workspace…" }) {
  return <StudioLoadingState title={title} description={message} variant="cards" count={3}/>;
}
function SiteStudioAccessBlocked({ message, onSignOut, onRetry }) {
  return <main className="studio-state studio-status-page studio-access-blocked-page"><section className="studio-empty studio-status-card" role="alert">
    <h1>Site Studio access is restricted</h1>
    <p>{message}</p>
    <button className="studio-primary" type="button" onClick={onSignOut}>Sign out</button>
    {onRetry && <button className="studio-secondary" type="button" onClick={onRetry}>Retry secure session</button>}
    <a href="/">Back to BringMyWeb</a>
  </section></main>;
}

export default function SiteStudioApp() {
  const pathname = window.location.pathname;
  const isPublicRoute = pathname.startsWith("/site/");
  const isPublicHomeRoute = pathname === "/";
  const slug = isPublicRoute ? getPublicSiteSlug(pathname) : "";
  const authMode = getSiteStudioAuthMode(pathname);
  const isAuthRoute = ["/login", "/signup", "/forgot-password", "/reset-password"].includes(pathname);
  const [user, setUser] = useState(null);
  const [authStatus, setAuthStatus] = useState("checking");
  const [accessMessage, setAccessMessage] = useState("");
  const [ownerMfaUser, setOwnerMfaUser] = useState(null);
  const [passwordRecovery, setPasswordRecovery] = useState(() => isPasswordRecoveryCallback(window.location));
  // A URL marker is only an intent, not proof of a recovery session. Keep the
  // callback credential in memory only, until the SDK resolves the first session.
  const recoveryBinding = React.useRef({ accessToken: getRecoveryCallbackAccessToken(window.location), userId: null });
  const [callbackNotice, setCallbackNotice] = useState(() => getOAuthCallbackError(window.location.search, window.location.hash));
  const authResolutionRef = React.useRef(0);
  const signOutInFlight = React.useRef(false);
  const verifiedAccount = React.useRef(null);
  const deploymentEnvironment = String(import.meta.env.VITE_SITE_STUDIO_DEPLOYMENT_ENVIRONMENT || (typeof __VERCEL_ENV__ === "string" ? __VERCEL_ENV__ : "development")).toLowerCase();
  // Production schema is intentionally gated until the reviewed Site Studio migrations
  // are validated and explicitly applied to Production Supabase.
  const deploymentAccess = getSiteStudioDeploymentAccess({
    deploymentEnvironment,
    supabaseUrl: SUPABASE_URL,
    productionSupabaseUrl: import.meta.env.VITE_SITE_STUDIO_PRODUCTION_SUPABASE_URL || "https://gttcbcmwibafbvkebhhh.supabase.co",
    productionSchemaReady: import.meta.env.VITE_SITE_STUDIO_PRODUCTION_SCHEMA_READY === "true"
  });
  const canOpenSiteStudio = deploymentAccess.allowed;
  const canResolveAuth = canOpenSiteStudio || deploymentAccess.status === "production-schema-pending";
  const [featuredReleases,setFeaturedReleases]=useState([]);
  const showFeaturedCatalogue=isPublicHomeRoute&&canOpenSiteStudio&&!callbackNotice&&!passwordRecovery&&!canShowLegalDraft(deploymentAccess,window.location.search)&&!isCommercialReviewRoute({environment:deploymentEnvironment,supabaseUrl:SUPABASE_URL,allowed:deploymentAccess.allowed,search:window.location.search});
  useEffect(()=>{
    setFeaturedReleases([]);
    if(!showFeaturedCatalogue)return;
    const controller=new AbortController();
    const timeout=setTimeout(()=>controller.abort(),5000);
    let active=true;
    readFeaturedReleaseRows(supabase,controller.signal).then(rows=>{if(active&&!controller.signal.aborted)setFeaturedReleases(rows);}).finally(()=>clearTimeout(timeout));
    return()=>{active=false;clearTimeout(timeout);controller.abort();};
  },[showFeaturedCatalogue]);

  const signOut = async () => {
    if (signOutInFlight.current) return;
    signOutInFlight.current = true;
    authResolutionRef.current += 1;
    verifiedAccount.current = null;
    setUser(null); setOwnerMfaUser(null); setAuthStatus("checking");
    try {
      window.sessionStorage.removeItem(AUTH_RETURN_TO_KEY);
    } catch {}
    try {
      const {error} = await restoreAuthSession(() => supabase.auth.signOut({scope:"local"}), {timeoutMs:20000});
      if(error) throw error;
      window.location.replace("/login");
    } catch {
      setAccessMessage("Sign-out could not be confirmed. Retry the secure session before switching accounts.");
      setAuthStatus("blocked");
    } finally {
      signOutInFlight.current = false;
    }
  };

  useEffect(()=>{
    if(!AFFILIATE_ENABLED||!canOpenSiteStudio||isPublicRoute||!(isPublicHomeRoute||isAuthRoute))return;
    try{captureAffiliateReferral({search:window.location.search,storage:window.localStorage,enabled:true});}catch{}
  },[canOpenSiteStudio,isPublicRoute,isPublicHomeRoute,isAuthRoute]);
  useEffect(()=>{
    if(!AFFILIATE_ENABLED||!canOpenSiteStudio||authStatus!=="allowed"||!user?.id||passwordRecovery)return;
    let active=true;
    try{
      const storage=window.localStorage;
      const code=readAffiliateReferral(storage);
      if(code)createAffiliateClient({supabase,enabled:true}).attribute(code).then(()=>{if(active&&readAffiliateReferral(storage)===code)clearAffiliateReferral(storage);}).catch(()=>{});
    }catch{}
    return()=>{active=false;};
  },[canOpenSiteStudio,authStatus,user?.id,passwordRecovery]);

  // Let React.lazy load the workspace only after the account access check.
  // Anonymous deep links must not eagerly download the private workspace.
  useEffect(() => {
    if (!canResolveAuth || isPublicRoute || isPublicHomeRoute || !SUPABASE_URL) return;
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
  }, [canResolveAuth, isPublicRoute, isPublicHomeRoute]);

  useEffect(() => {
    if (!canResolveAuth || isPublicRoute || isPublicHomeRoute) return;
    let active = true;
    let recoveryDetected = passwordRecovery;
    let authSubscription = null;

    const resolveAccess = async (nextUser) => {
      if (!active || signOutInFlight.current) return;
      const version = ++authResolutionRef.current;
      const current = () => active && version === authResolutionRef.current && !signOutInFlight.current;
      if (!nextUser) {
        verifiedAccount.current = null;
        setUser(null);
        setOwnerMfaUser(null);
        setAccessMessage("");
        setAuthStatus("signed-out");
        return;
      }
      verifiedAccount.current = null;
      setUser(null); setOwnerMfaUser(null); setAccessMessage("");
      setAuthStatus("checking");
      const isProductionOwner = deploymentEnvironment === "production"
        && nextUser.email?.trim().toLowerCase() === "bhavishyanamdeo23@gmail.com";
      if (isProductionOwner) {
        const { data: assurance, error: assuranceError } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
        if (!current()) return;
        if (assuranceError) {
          setUser(nextUser);
          setAccessMessage("Production owner authenticator status could not be verified. Please sign in again.");
          setAuthStatus("blocked");
          return;
        }
        if (assurance?.currentLevel !== "aal2") {
          setUser(nextUser);
          setOwnerMfaUser(nextUser);
          setAuthStatus("owner-mfa");
          return;
        }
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
      if (isProductionOwner && profile?.platform_role === "member") {
        const { error: bootstrapError } = await supabase.functions.invoke("production-owner-bootstrap", { body: {} });
        if (!current()) return;
        if (bootstrapError) {
          setUser(nextUser);
          setAccessMessage("Production owner setup could not be completed safely. Contact support for review.");
          setAuthStatus("blocked");
          return;
        }
        const { data: refreshedProfile, error: refreshedProfileError } = await supabase
          .from("profiles")
          .select("platform_role")
          .eq("id", nextUser.id)
          .maybeSingle();
        if (!current()) return;
        if (refreshedProfileError || refreshedProfile?.platform_role !== "owner") {
          setUser(nextUser);
          setAccessMessage("Production owner role could not be independently verified after setup. Contact support for review.");
          setAuthStatus("blocked");
          return;
        }
        profile = refreshedProfile;
      }
      if (!current()) return;
      setOwnerMfaUser(null);
      if (!canPlatformOwnerEnterSiteStudio(nextUser, profile)) {
        setUser(nextUser);
        setAccessMessage("This account does not currently have permission to enter Site Studio. Contact the workspace administrator if you believe this is a mistake.");
        setAuthStatus("blocked");
        return;
      }
      verifiedAccount.current = nextUser.id;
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
        if (signOutInFlight.current) return;
        if (event === "PASSWORD_RECOVERY") {
          authResolutionRef.current += 1;
          verifiedAccount.current = null;
          recoveryDetected = true;
          recoveryBinding.current = { accessToken: "", userId: session?.user?.id || null };
          setPasswordRecovery(true);
          setUser(session?.user || null);
          setAuthStatus("recovery");
          return;
        }
        if (!["SIGNED_IN", "SIGNED_OUT", "USER_UPDATED"].includes(event)) return;
        if (event === "SIGNED_OUT") {
          recoveryDetected = false;
          recoveryBinding.current = { accessToken: "", userId: null };
          setPasswordRecovery(false);
          authResolutionRef.current += 1;
          verifiedAccount.current = null;
          setUser(null); setOwnerMfaUser(null);
          setAccessMessage(""); setAuthStatus("signed-out");
          try { window.sessionStorage.removeItem(AUTH_RETURN_TO_KEY); } catch {}
          return;
        }
        // Updating a password emits USER_UPDATED. Keep the recovery screen and
        // its confirmation mounted for the same account; never rebind it to
        // an unrelated session or send it into the normal access resolver.
        if (recoveryDetected) {
          const recoveryUser = session?.user || null;
          if (!recoveryBinding.current.userId || recoveryUser?.id !== recoveryBinding.current.userId) {
            recoveryBinding.current = { accessToken: "", userId: null };
            setUser(null);
          } else {
            setUser(recoveryUser);
          }
          setAuthStatus("recovery");
          return;
        }
        if (event === "SIGNED_IN" && verifiedAccount.current === session?.user?.id) return;
        const eventVersion = ++authResolutionRef.current;
        verifiedAccount.current = null;
        setUser(null); setOwnerMfaUser(null); setAuthStatus("checking");
        window.setTimeout(() => {
          if (active && !recoveryDetected && eventVersion === authResolutionRef.current) void resolveAccess(session?.user || null);
        }, 0);
      });
      authSubscription = listener.subscription;
    };

    // A timeout does not cancel getSession or release the SDK lock. Never register
    // the listener or offer a second sign-in while that original request is pending.
    const initialSession = Promise.resolve().then(() => supabase.auth.getSession());
    const initialVersion = authResolutionRef.current;
    let completed = false;
    const finishInitial = ({data,error}) => {
      if (!active || completed || signOutInFlight.current || initialVersion !== authResolutionRef.current) return;
      completed = true;
      subscribeToAuthChanges();
      if (!active || signOutInFlight.current || initialVersion !== authResolutionRef.current) return;
      if (recoveryDetected) {
        const session = data?.session;
        const binding = recoveryBinding.current;
        const matchesCallback = Boolean(binding.accessToken && session?.access_token === binding.accessToken);
        const matchesRecoveryEvent = Boolean(binding.userId && session?.user?.id === binding.userId);
        const recoveryUser = !error && !callbackNotice && (matchesCallback || matchesRecoveryEvent) ? session?.user || null : null;
        recoveryBinding.current = { accessToken: "", userId: recoveryUser?.id || null };
        setUser(recoveryUser);
        setAuthStatus("recovery");
      } else if (error) {
        setAccessMessage("We could not restore your sign-in session. Please sign in again.");
        setAuthStatus("signed-out");
      } else void resolveAccess(data?.session?.user || null);
    };
    restoreAuthSession(() => initialSession, {timeoutMs:20000}).then(finishInitial).catch(reason => {
      if (!active || completed || initialVersion !== authResolutionRef.current) return;
      if (reason?.name === "AuthSessionTimeoutError") {
        setAccessMessage("Your secure session is taking longer than expected. Retry to reopen the workspace; you do not need to choose another account yet.");
        setAuthStatus("restore-timeout");
        // If the original SDK request eventually finishes, use its result.
        initialSession.then(finishInitial, error => finishInitial({error}));
      } else finishInitial({error:reason});
    });

    return () => {
      active = false;
      authResolutionRef.current += 1;
      authSubscription?.unsubscribe();
    };
  }, [canResolveAuth, isPublicRoute, isPublicHomeRoute, passwordRecovery]);

  useEffect(() => {
    if (!callbackNotice) return;
    const url = new URL(window.location.href);
    const callbackKeys = ["error", "error_code", "error_description"];
    callbackKeys.forEach((key) => url.searchParams.delete(key));
    const fragment = new URLSearchParams(url.hash.slice(1));
    if (fragment.has("error") || fragment.has("error_code")) {
      callbackKeys.forEach((key) => fragment.delete(key));
      url.hash = fragment.toString();
    }
    window.history.replaceState({}, document.title, url.pathname + url.search + url.hash);
  }, [callbackNotice]);

  useEffect(() => {
    if (authStatus !== "allowed" || passwordRecovery) return;
    let stored = "";
    try {
      stored = window.sessionStorage.getItem(AUTH_RETURN_TO_KEY) || "";
      if (stored) window.sessionStorage.removeItem(AUTH_RETURN_TO_KEY);
    } catch { /* Optional return target. */ }
    if (!isAuthRoute && !stored) return;
    const queryTarget = new URLSearchParams(window.location.search).get("next");
    const destination = getSafeSiteStudioReturnTo(stored || queryTarget, window.location.origin);
    const current = window.location.pathname + window.location.search + window.location.hash;
    if (current !== destination) window.location.replace(destination);
  }, [authStatus, passwordRecovery, isAuthRoute]);

  // Review and callback routes take precedence over the public home.
  if (isPublicHomeRoute && isCommercialReviewRoute({environment:deploymentEnvironment,supabaseUrl:SUPABASE_URL,allowed:deploymentAccess.allowed,search:window.location.search})) return <Suspense fallback={<SiteStudioLoading title="Opening pricing review"/>}><LazyCommercialReview/></Suspense>;
  if (isPublicHomeRoute && canShowLegalDraft(deploymentAccess, window.location.search)) return <Suspense fallback={<SiteStudioLoading title="Opening policy drafts"/>}><LazyLegalDraftCentre/></Suspense>;
  if (isPublicHomeRoute && callbackNotice) return <SiteStudioAuthExperience mode="signup" notice={callbackNotice}/>;
  if (isPublicHomeRoute) return <Suspense fallback={<SiteStudioLoading title="Opening Bring My Web"/>}><BusinessHome affiliateEnabled={canOpenSiteStudio&&AFFILIATE_ENABLED} supportEnabled={canOpenSiteStudio&&import.meta.env.VITE_SITE_CUSTOMER_SUPPORT_ENABLED==="true"} legalPreview={canShowLegalDraft(deploymentAccess,"?legal-preview=1")} featuredReleases={showFeaturedCatalogue?featuredReleases:[]}/></Suspense>;
  if (!canResolveAuth || isPublicRoute) {
    const productionPending = deploymentAccess.status === "production-schema-pending";
    const title = productionPending ? "Production Site Studio setup pending" : "Site Studio is safely paused";
    const message = productionPending
      ? "The Production database baseline is installed, but this deployment's explicit workspace-readiness flag is still off. Sign-in and owner authenticator verification may proceed; workspace data and public publishing remain paused until readiness is enabled."
      : "This deployment is not connected to its permitted Supabase project. Preview must use Testing001 and Production must use its separate Production project. No Site Studio account data will be opened or written here.";
    return <main className="studio-state studio-status-page studio-deployment-status"><section className="studio-status-card" role="alert"><h1>{title}</h1><p>{message}</p></section></main>;
  }
  if (isPublicRoute) return <Suspense fallback={<StudioLoadingState title="Loading your website" description="Preparing the published website and its content…" variant="public"/>}><LazySiteStudioPublicPage slug={slug}/></Suspense>;
  if (authStatus === "restore-timeout") return <main className="studio-state studio-status-page"><section className="studio-status-card" role="alert"><h1>Secure session still connecting</h1><p>{accessMessage}</p><button className="studio-primary" type="button" onClick={()=>window.location.reload()}>Retry secure session</button><a href="/">Return to BringMyWeb</a></section></main>;
  // A recovery URL can render before Supabase has restored the recovery session.
  // Keep the reset form gated until the callback/session check completes.
  if (passwordRecovery && authStatus === "checking") {
    return <SiteStudioLoading title="Verifying your password reset link" message="Checking your secure recovery session…" />;
  }
  if (authStatus === "recovery" || passwordRecovery) {
    return <SiteStudioAuthExperience mode="reset" notice={callbackNotice} recoverySession={Boolean(user)}/>;
  }
  if (authStatus === "checking") return <SiteStudioLoading title="Opening your workspace" message="Restoring your sign-in session…" />;
  if (authStatus === "owner-mfa" && ownerMfaUser) return <SiteStudioAuthExperience mode="signin" productionOwnerAuth={true} ownerMfaUser={ownerMfaUser}/>;
  if (authStatus === "blocked") return <SiteStudioAccessBlocked message={accessMessage} onSignOut={signOut} onRetry={()=>window.location.reload()}/>;
  if (authStatus === "signed-out") return <SiteStudioAuthExperience mode={authMode} notice={accessMessage || callbackNotice} productionOwnerAuth={deploymentEnvironment === "production"}/>;
  if (!canOpenSiteStudio) return <main className="studio-state studio-status-page studio-deployment-status"><section className="studio-status-card" role="alert"><h1>Production Site Studio setup pending</h1><p>Owner identity verification is complete. Workspace data and public publishing remain paused until the Production readiness flag is explicitly enabled.</p></section></main>;
  if (!user) return <StudioLoadingState title="Opening your workspace" description="Your account is verified. Preparing your websites and tools…"/>;
  if (isLegalOperatorPreviewRoute(pathname,deploymentEnvironment,SUPABASE_URL)) return <Suspense fallback={<SiteStudioLoading title="Checking legal operator access"/>}><LazyLegalOperator key={user.id} client={supabase} onSignOut={signOut}/></Suspense>;
  return <Suspense fallback={<SiteStudioLoading title="Preparing your workspace" message="Preparing your workspace… Loading your websites and tools…" />}><LazySiteStudioWorkspace key={user.id} user={user} onSignOut={signOut}/></Suspense>;
}

