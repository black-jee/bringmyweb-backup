import {SupportThread,SupportActivity} from "./intelligent-support/SupportThread.jsx";
import OwnerSupportIntelligence from "./intelligent-support/OwnerSupportIntelligence.jsx";
import {INTELLIGENCE_ENABLED} from "./intelligent-support/support-intelligence-model.js";
import {SUPPORT_THREADS_ENABLED} from "./intelligent-support/support-thread-model.js";
import FinanceLegacyOrderDiagnostic from "./finance-v2/FinanceLegacyOrderDiagnostic.jsx";
import FinanceAdvancedControls from "./finance-v2/FinanceAdvancedControls.jsx";
import FinanceReviewCentre from "./finance-v2/FinanceReviewCentre.jsx";
import OwnerProblemReports from "./OwnerProblemReports.jsx";
import OwnerRefundWorkspace from "./finance-v2/OwnerRefundWorkspace.jsx";
import OwnerBillingRetention from "./finance-v2/OwnerBillingRetention.jsx";
import {OwnerDiscoverySummary} from "./finance-v2/CustomerDiscovery.jsx";
import {useOwnerRefundAttention,useOwnerAffiliateAttention} from "./finance-v2/useOwnerRefundAttention.js";
import GrowthStudio from "./commercial/GrowthStudio.jsx";
import OwnerFinanceAccess from "./commercial/OwnerFinanceAccess.jsx";
import React, { useEffect, useRef, useState } from "react";
import { supabase } from "../services/supabase/client.js";
import { restoreAuthSession } from "./auth/session-restore.js";
import { readOwnerSupportAccess, supportAccessQueues } from "./owner-support-access.js";
import WebsiteSubscriptionsPanel from "./WebsiteSubscriptionsPanel.jsx";
import TemplateRequestsPanel from "./TemplateRequestsPanel.jsx";
import AffiliateOperatorPanel from "./affiliate/AffiliateOperatorPanel.jsx";
import { OwnerTemplateCatalogue, OwnerSecurityStatus, OwnerServiceStatus } from "./BhavishyaExistingModules.jsx";
import { summarizeSiteEntitlements } from "./bhavishya-dashboard-summary.js";
import {readOwnerQueueCounts,readLegacyOwnerQueueCounts,summarizeOwnerQueueCounts} from "./owner-queue-counts.js";

const TEMPLATE_ON_DEMAND_ENABLED = import.meta.env.VITE_SITE_TEMPLATE_ON_DEMAND_ENABLED === "true";
const GROWTH_STUDIO_ENABLED = import.meta.env.VITE_GROWTH_STUDIO_ENABLED !== "false" && import.meta.env.VITE_SITE_STUDIO_DEPLOYMENT_ENVIRONMENT === "preview" && import.meta.env.VITE_SUPABASE_URL === "https://vctyqqzedytovfsayqae.supabase.co";
const CUSTOMER_SUPPORT_ENABLED = import.meta.env.VITE_SITE_CUSTOMER_SUPPORT_ENABLED === "true";
const FINANCE_V2_PREVIEW = import.meta.env.VITE_SITE_STUDIO_DEPLOYMENT_ENVIRONMENT === "preview" && import.meta.env.VITE_SUPABASE_URL === "https://vctyqqzedytovfsayqae.supabase.co";
const AFFILIATE_OPERATOR_ENABLED = import.meta.env.VITE_SITE_AFFILIATE_ENABLED === "true" && import.meta.env.VITE_SITE_AFFILIATE_OPERATOR_ENABLED === "true";

const PUBLIC_REVIEWS_ENABLED=import.meta.env.VITE_SITE_PUBLIC_REVIEWS_ENABLED === "true";
const OWNER_NOTIFICATION_QUEUES=Object.freeze([...(CUSTOMER_SUPPORT_ENABLED?["support"]:[]),...(PUBLIC_REVIEWS_ENABLED?["reviews"]:[]),...(FINANCE_V2_PREVIEW?["reports"]:[]),...(TEMPLATE_ON_DEMAND_ENABLED?["template_requests"]:[])]);

const ALLOWED_OWNER_EMAIL = "bhavishya@auth.bhavishyacodz.invalid";
const LEGACY_OWNER_EMAIL = "bhavishyanamdeo23@gmail.com";
const OWNER_USERNAME = "bhavishya";
const EMPTY_PLATFORM_SUMMARY = {
  totalWebsites: null,
  customersWithWebsites: null,
  publishedWebsites: null,
  activeTrials: null,
  paidWebsites: null,
  needsReview: null,
  error: "",
  updatedAt: null
};

function AccessMessage({ title, message, action }) {
  return <main className="bhavishya-shell"><section className="bhavishya-card bhavishya-message" role="status">
    <span className="bhavishya-mark">B</span><p className="bhavishya-kicker">PRIVATE WORKSPACE</p>
    <h1>{title}</h1><p>{message}</p>{action}
  </section></main>;
}

export default function BhavishyaDashboardApp() {
  const [status, setStatus] = useState("checking");
  const [verifiedOwnerId, setVerifiedOwnerId] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [platformSummary, setPlatformSummary] = useState(EMPTY_PLATFORM_SUMMARY);
  const [summaryRefresh, setSummaryRefresh] = useState(0);
  const [dashboardView, setDashboardView] = useState("overview");
  const [supportTickets, setSupportTickets] = useState([]);
  const [supportTicket, setSupportTicket] = useState(null);
  const [supportNotes, setSupportNotes] = useState([]);
  const [supportAccess, setSupportAccess] = useState("checking");
  const supportAccessRef = useRef("checking");
  const supportAccessEpoch = useRef(0);
  const [supportAccessRevision, setSupportAccessRevision] = useState(0);
  const [notificationOpen, setNotificationOpen] = useState(false);
  const [notificationCountState,setNotificationCountState]=useState(null);
  const rawNotificationCounts=verifiedOwnerId&&notificationCountState?.owner===verifiedOwnerId?notificationCountState.counts:{};
  const notificationCounts={...rawNotificationCounts,support:supportAccess==="verified"?rawNotificationCounts.support:null,templateRequests:rawNotificationCounts.template_requests};
  const notificationCountsSummary=summarizeOwnerQueueCounts(OWNER_NOTIFICATION_QUEUES,notificationCounts);
  const [notificationActivity,setNotificationActivity]=useState(null);
  const notificationItems=verifiedOwnerId&&notificationActivity?.owner===verifiedOwnerId?notificationActivity.items.filter(item=>item.kind!=="feedback"||supportAccess==="verified"):[];
  const [notificationLoading, setNotificationLoading] = useState(false);
  const [notificationError, setNotificationError] = useState("");
  const [notificationRefresh, setNotificationRefresh] = useState(0);
  const [refundRefresh,setRefundRefresh]=useState(0);
  const refundAttention=useOwnerRefundAttention(supabase,FINANCE_V2_PREVIEW&&status==="owner"?verifiedOwnerId:null,refundRefresh);
  const refundOpenCount=refundAttention?.data?.total??null;
  const affiliateAttentionEnabled=FINANCE_V2_PREVIEW&&AFFILIATE_OPERATOR_ENABLED&&import.meta.env.VITE_SITE_AFFILIATE_ENROLLMENT_PREVIEW==="true"&&import.meta.env.VITE_SITE_AFFILIATE_TEST_ENABLED==="true";
  const affiliateAttention=useOwnerAffiliateAttention(supabase,affiliateAttentionEnabled&&status==="owner"?verifiedOwnerId:null,refundRefresh);
  const affiliateOpenCount=affiliateAttention?.data?.total??null;
  const openAffiliates=()=>{setNotificationOpen(false);setDashboardView("affiliates");};
  const combinedNotificationTotal=notificationCountsSummary.total + (refundOpenCount??0) + (affiliateOpenCount??0);
  const notificationTotal=Number.isSafeInteger(combinedNotificationTotal)?combinedNotificationTotal:0;
  const notificationCountsUnknown=!Number.isSafeInteger(combinedNotificationTotal)||notificationCountsSummary.unknown||(FINANCE_V2_PREVIEW&&refundOpenCount===null)||(affiliateAttentionEnabled&&affiliateOpenCount===null);
  const openRefunds=()=>{setNotificationOpen(false);setRefundAttentionMessage("");setDashboardView("refunds");};
  const refreshRefundAttention=()=>setRefundRefresh(v=>v+1);
  const lastRefundCount=useRef(null);
  const [refundAttentionMessage,setRefundAttentionMessage]=useState("");
  useEffect(()=>{
    if(status!=="owner"||!verifiedOwnerId){lastRefundCount.current=null;setRefundAttentionMessage("");return;}
    const count=refundAttention?.data?.awaitingReview;
    if(!Number.isSafeInteger(count))return;
    const last=lastRefundCount.current;
    if(last?.owner===verifiedOwnerId&&count>last.count)setRefundAttentionMessage("Refund requests awaiting review increased to "+count+".");
    lastRefundCount.current={owner:verifiedOwnerId,count};
  },[status,verifiedOwnerId,refundAttention]);
  const [notificationMessage, setNotificationMessage] = useState("");
  const lastQueueCountsRef = useRef(null);
  const [supportStatusFilter, setSupportStatusFilter] = useState("new");
  const [supportMutationBusy, setSupportBusy] = useState(false);
  const [supportListBusy, setSupportListBusy] = useState(false);
  const [supportDetailBusy, setSupportDetailBusy] = useState(false);
  const supportBusy = supportMutationBusy || supportListBusy || supportDetailBusy;
  const supportListRequest = useRef(0);
  const supportDetailRequest = useRef(0);
  const [supportError, setSupportError] = useState("");
  const [supportNoteDraft, setSupportNoteDraft] = useState("");
  const supportMutationLock=useRef(false);
  const [customerReviews, setCustomerReviews] = useState([]);
  const [reviewStatusFilter, setReviewStatusFilter] = useState("pending");
  const [reviewBusy, setReviewBusy] = useState(false);
  const [reviewError, setReviewError] = useState("");
  const [loginUsername, setLoginUsername] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [passwordSetupOpen, setPasswordSetupOpen] = useState(false);
  const [newOwnerPassword, setNewOwnerPassword] = useState("");
  const [confirmOwnerPassword, setConfirmOwnerPassword] = useState("");
  const [passwordSetupNotice, setPasswordSetupNotice] = useState("");
  const [sessionCheck, setSessionCheck] = useState(0);
  const requestRef = useRef(0);
  const deniedUnauthorisedAccountRef = useRef(false);
  const closeSupportTicket = () => {
    supportDetailRequest.current += 1;
    setSupportDetailBusy(false);
    setSupportTicket(null);
    setSupportNotes([]);
    setSupportNoteDraft("");
  };

  const invalidateSupportAccess = () => {
    supportAccessEpoch.current += 1;
    supportAccessRef.current = "checking";
    setSupportAccess("checking");
    supportListRequest.current += 1;
    setSupportListBusy(false);
    setSupportTickets([]);
    closeSupportTicket();
    setSupportError("");
    setNotificationActivity(null);
    setNotificationCountState(null);
    lastQueueCountsRef.current=null;
    setNotificationMessage("");
  };
  const retrySupportAccess = () => {
    invalidateSupportAccess();
    setSupportAccessRevision(v=>v+1);
  };
  useEffect(() => {
    if (!CUSTOMER_SUPPORT_ENABLED || status!=="owner" || !verifiedOwnerId) return;
    const epoch=supportAccessEpoch.current;
    let active=true;
    void readOwnerSupportAccess(supabase,verifiedOwnerId).then(result=>{
      if(!active||epoch!==supportAccessEpoch.current)return;
      supportAccessRef.current=result;
      setSupportAccess(result);
    });
    return()=>{active=false;};
  },[status,verifiedOwnerId,supportAccessRevision]);

  useEffect(() => {
    if(supportAccess!=="verified")return;
    if(dashboardView==="support")void loadSupportTickets();
    else if(dashboardView==="reviews")void loadSupportTickets("all");
  },[supportAccess]);

  useEffect(() => {
    const goBack = () => {
      closeSupportTicket();
      setNotificationOpen(false);
      setDashboardView("overview");
    };
    window.addEventListener("bhavishya:subscriptions-back", goBack);
    return () => window.removeEventListener("bhavishya:subscriptions-back", goBack);
  }, []);

  // Android/browser Back should move to the dashboard overview, not discard
  // the authenticated workspace. Keep a same-URL history guard while signed in.
  useEffect(() => {
    if (status !== "owner") return undefined;
    const historyKey = "__bhavishyaDashboard";
    const currentUrl = window.location.href;
    const restoreGuardEntry = () => {
      window.history.pushState({ ...(window.history.state || {}), [historyKey]: true }, "", currentUrl);
    };
    if (!window.history.state?.[historyKey]) {
      window.history.pushState({ ...(window.history.state || {}), [historyKey]: true }, "", currentUrl);
      window.history.pushState({ ...(window.history.state || {}), [historyKey]: true }, "", currentUrl);
    }
    const handlePhoneBack = () => {
      if (dashboardView !== "overview" || notificationOpen || supportTicket) {
        setDashboardView("overview");
        setNotificationOpen(false);
        closeSupportTicket();
      }
      restoreGuardEntry();
    };
    window.addEventListener("popstate", handlePhoneBack);
    return () => window.removeEventListener("popstate", handlePhoneBack);
  }, [status, dashboardView, notificationOpen, supportTicket]);

  useEffect(() => {
    if (status !== "owner") {
      setPlatformSummary(EMPTY_PLATFORM_SUMMARY);
      return undefined;
    }

    let active = true;
    const loadPlatformSummary = async () => {
      const { data, error: requestError } = await supabase.rpc("admin_list_site_entitlement_monitor", {
        p_status: "all"
      });
      if (!active) return;
      if (requestError) {
        setPlatformSummary({
          ...EMPTY_PLATFORM_SUMMARY,
          error: "Live platform metrics are temporarily unavailable."
        });
        return;
      }
      setPlatformSummary({
        ...summarizeSiteEntitlements(data),
        error: "",
        updatedAt: new Date().toISOString()
      });
    };

    void loadPlatformSummary();
    const timer = window.setInterval(() => { void loadPlatformSummary(); }, 30000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [status, summaryRefresh]);

  useEffect(() => {
    document.title = "BHAVISHYA DASHBOARD";
    let active = true;
    let subscription = null;

    const verifyOwner = async (user) => {
      const request = ++requestRef.current;
      if (active) { invalidateSupportAccess(); setVerifiedOwnerId(null); }
      if (!user) {
        if (active && request === requestRef.current) setStatus("signed-out");
        return;
      }
      if (active) setStatus("checking");
      try {
        const currentEmail = user.email?.trim().toLowerCase();
        const isInitialOwner = currentEmail === LEGACY_OWNER_EMAIL;
        const isAllowedOwnerEmail = currentEmail === ALLOWED_OWNER_EMAIL || isInitialOwner;
        if (!isAllowedOwnerEmail) {
          deniedUnauthorisedAccountRef.current = true;
          await supabase.auth.signOut({ scope: "local" });
          if (active && request === requestRef.current) {
            setError("This account is not authorised for the BHAVISHYA owner workspace.");
            setStatus("denied");
          }
          return;
        }
        const { data: profile, error: profileError } = await supabase
          .from("profiles")
          .select("platform_role")
          .eq("id", user.id)
          .maybeSingle();
        if (!active || request !== requestRef.current) return;
        if (profileError) {
          setError("We couldn't verify owner access. Please try again.");
          setStatus("blocked");
          return;
        }
        if (profile?.platform_role !== "owner") {
          setError(`This account is not provisioned as the BHAVISHYA owner in the Preview database. Owner access must be provisioned by an authorised administrator; sample/demo access is not available.`);
          setStatus("denied");
          return;
        }

        setError("");
        if (isInitialOwner) setPasswordSetupOpen(true);
        setVerifiedOwnerId(user.id);
        setStatus("owner");
        setSupportAccessRevision(v=>v+1);
      } catch {
        if (active && request === requestRef.current) {
          setError("Owner verification is temporarily unavailable. Please reload and try again.");
          setStatus("blocked");
        }
      }
    };

    restoreAuthSession(() => supabase.auth.getSession(), { timeoutMs: 12000 }).then(({ data, error: sessionError }) => {
      if (!active) return;
      const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
        if (!active) return;
        if (!["SIGNED_IN", "SIGNED_OUT", "TOKEN_REFRESHED", "USER_UPDATED", "MFA_CHALLENGE_VERIFIED"].includes(event)) return;
        requestRef.current += 1;
        invalidateSupportAccess();
        if (event === "SIGNED_OUT" && deniedUnauthorisedAccountRef.current) {
          setStatus("denied");
          return;
        }
        window.setTimeout(() => { if (active) void verifyOwner(session?.user || null); }, 0);
      });
      subscription = listener.subscription;
      if (sessionError) {
        setError("Your secure session could not be restored. Sign in to continue.");
        setStatus("signed-out");
        return;
      }
      void verifyOwner(data?.session?.user || null);
    }).catch(() => {
      if (active) {
        setError("Your secure session could not be restored. Sign in to continue.");
        setStatus("signed-out");
      }
    });

    return () => {
      active = false;
      requestRef.current += 1;
      subscription?.unsubscribe();
    };
  }, [sessionCheck]);

  const signInWithUsername = async (event) => {
    event.preventDefault();
    setError("");
    if (loginUsername.trim().toLowerCase() !== OWNER_USERNAME) {
      setError("That username is not recognised.");
      return;
    }
    if (!loginPassword) {
      setError("Enter your password to continue.");
      return;
    }
    setBusy(true);
    deniedUnauthorisedAccountRef.current = false;
    try {
      const { data: signInData, error: signInError } = await supabase.auth.signInWithPassword({
        email: ALLOWED_OWNER_EMAIL,
        password: loginPassword
      });
      if (signInError) throw signInError;
      const signedInUser = signInData?.user;
      if (!signedInUser || signedInUser.email?.trim().toLowerCase() !== ALLOWED_OWNER_EMAIL) {
        await supabase.auth.signOut({ scope: "local" });
        throw new Error("Unexpected owner identity.");
      }
      const { data: ownerProfile, error: ownerProfileError } = await supabase
        .from("profiles")
        .select("platform_role")
        .eq("id", signedInUser.id)
        .maybeSingle();
      if (ownerProfileError || ownerProfile?.platform_role !== "owner") {
        await supabase.auth.signOut({ scope: "local" });
        throw new Error("Owner role verification failed.");
      }
      const { data: identityData, error: identityError } = await supabase.auth.getUserIdentities();
      if (identityError) {
        setPasswordSetupNotice("Password login works. Google sign-in remains linked until its removal can be safely verified.");
      } else {
        const identities = identityData?.identities || [];
        const hasPasswordIdentity = identities.some((identity) => identity.provider === "email");
        const googleIdentity = identities.find((identity) => identity.provider === "google");
        if (hasPasswordIdentity && googleIdentity) {
          const { error: unlinkError } = await supabase.auth.unlinkIdentity(googleIdentity);
          setPasswordSetupNotice(unlinkError
            ? "Password login works. Google sign-in remains linked because Supabase did not confirm safe removal."
            : "Password login verified. Google sign-in has been removed.");
        } else if (googleIdentity) {
          setPasswordSetupNotice("Password login works, but a separate password identity is not available to verify Google removal. Google sign-in remains linked.");
        } else {
          setPasswordSetupNotice("Password login verified. Username-only sign-in is ready.");
        }
      }
      setLoginPassword("");
    } catch {
      setError("Username or password is incorrect. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const saveOwnerPassword = async (event) => {
    event.preventDefault();
    setPasswordSetupNotice("");
    if (newOwnerPassword.length < 12) {
      setError("Use at least 12 characters for your password.");
      return;
    }
    if (newOwnerPassword !== confirmOwnerPassword) {
      setError("The passwords do not match.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const { data, error: setupError } = await supabase.functions.invoke("bhavishya-owner-initial-setup", {
        body: { password: newOwnerPassword }
      });
      if (setupError || data?.ok !== true) throw setupError || new Error("Initial setup was not confirmed.");
      setNewOwnerPassword("");
      setConfirmOwnerPassword("");
      setPasswordSetupNotice("Initial password saved. Sign in with username bhavishya and your new password.");
      await supabase.auth.signOut({ scope: "local" });
      setPasswordSetupOpen(false);
      setStatus("signed-out");
    } catch {
      setError("The password could not be saved. Your current session may need to be refreshed.");
    } finally {
      setBusy(false);
    }
  };

  const loadCustomerReviews = async (statusFilter = reviewStatusFilter) => {
    if (import.meta.env.VITE_SITE_PUBLIC_REVIEWS_ENABLED !== "true") return;
    setReviewBusy(true); setReviewError("");
    try {
      const { data, error: requestError } = await supabase.rpc("list_site_customer_reviews", { p_status: statusFilter === "all" ? "all" : statusFilter, p_limit: 100 });
      if (requestError) throw requestError;
      setCustomerReviews(Array.isArray(data) ? data : []);
    } catch { setReviewError("The private review queue is temporarily unavailable."); }
    finally { setReviewBusy(false); }
  };

  const moderateCustomerReview = async (reviewId, nextStatus) => {
    if (!reviewId || !["approved","rejected"].includes(nextStatus) || reviewBusy) return;
    setReviewBusy(true); setReviewError("");
    try {
      const { error: requestError } = await supabase.rpc("moderate_site_customer_review", { p_review_id: reviewId, p_status: nextStatus });
      if (requestError) throw requestError;
      setNotificationRefresh(v=>v+1);
      await loadCustomerReviews();
    } catch { setReviewError("The review could not be moderated. Owner verification may have expired."); }
    finally { setReviewBusy(false); }
  };

  const loadSupportTickets = async (statusFilter = supportStatusFilter) => {
    const request = ++supportListRequest.current;
    const session = requestRef.current;
    if (!CUSTOMER_SUPPORT_ENABLED) { setSupportTickets([]); closeSupportTicket(); setSupportListBusy(false); return; }
    if (supportAccessRef.current!=="verified") return;
    setSupportListBusy(true);
    setSupportError("");
    try {
      const { data, error: requestError } = await supabase.rpc("list_site_customer_support_tickets", {
        p_status: statusFilter === "all" ? null : statusFilter,
        p_limit: 50,
        p_before: null
      });
      if (request !== supportListRequest.current || session !== requestRef.current) return;
      if (requestError || !Array.isArray(data)) throw new Error("unavailable");
      setSupportTickets(data);
    } catch {
      if (request === supportListRequest.current && session === requestRef.current) { setSupportTickets([]); closeSupportTicket(); setSupportError("The private support inbox is temporarily unavailable. Check access or retry."); }
    } finally {
      if (request === supportListRequest.current) setSupportListBusy(false);
    }
  };

  const openSupportTicket = async (ticketId) => {
    if (!CUSTOMER_SUPPORT_ENABLED || !ticketId) return;
    if (supportAccessRef.current!=="verified" || supportMutationLock.current) return;
    const request = ++supportDetailRequest.current;
    const session = requestRef.current;
    setSupportDetailBusy(true);
    setSupportError("");
    setSupportTicket(null);
    setSupportNotes([]);
    setSupportNoteDraft("");
    try {
      const [detail, notes] = await Promise.all([
        supabase.rpc("get_site_customer_support_ticket", { p_ticket_id: ticketId }),
        supabase.rpc("list_site_customer_support_internal_notes", { p_ticket_id: ticketId })
      ]);
      if (request !== supportDetailRequest.current || session !== requestRef.current) return;
      if (detail.error || notes.error || !Array.isArray(detail.data) || detail.data.length !== 1 || detail.data[0]?.ticket_id !== ticketId || !Array.isArray(notes.data)) throw new Error("unavailable");
      setSupportTicket(detail.data[0]);
      setSupportNotes(notes.data);
    } catch {
      if (request === supportDetailRequest.current && session === requestRef.current) setSupportError("This ticket could not be opened. Check your connection or owner access and retry.");
    } finally {
      if (request === supportDetailRequest.current) setSupportDetailBusy(false);
    }
  };

  const updateSupportStatus = async (nextStatus) => {
    if (supportAccessRef.current!=="verified" || !supportTicket || supportBusy || supportMutationLock.current || nextStatus===supportTicket.status) return;
    if (!["new","in_progress","resolved","closed"].includes(nextStatus) || (["resolved","closed"].includes(supportTicket.status)&&nextStatus!=="in_progress")) return;
    const ticketId=supportTicket.ticket_id;
    const epoch=supportAccessEpoch.current,session=requestRef.current,selection=supportDetailRequest.current;
    const stillCurrent=()=>supportAccessRef.current==="verified"&&epoch===supportAccessEpoch.current&&session===requestRef.current&&selection===supportDetailRequest.current;
    supportMutationLock.current=true;
    setSupportBusy(true);
    setSupportError("");
    try {
      const { data,error: requestError } = await supabase.rpc("update_site_customer_support_ticket_status", {
        p_ticket_id: ticketId,
        p_status: nextStatus
      });
      if(!stillCurrent())return;
      const confirmed=Array.isArray(data)&&data.length===1?data[0]:null;
      if (requestError || confirmed?.ticket_id!==ticketId || confirmed.status!==nextStatus || !Number.isFinite(Date.parse(confirmed.updated_at))) throw new Error("unconfirmed");
      setSupportTicket(current=>current?.ticket_id===ticketId?{...current,status:confirmed.status,updated_at:confirmed.updated_at}:current);
      setNotificationRefresh(v=>v+1);
      await loadSupportTickets();
    } catch {
      if(stillCurrent())setSupportError("The status change could not be confirmed. Refresh the ticket before retrying.");
    } finally {
      supportMutationLock.current=false;
      setSupportBusy(false);
    }
  };

  const addSupportInternalNote = async (event) => {
    event.preventDefault();
    if (supportAccessRef.current!=="verified" || !supportTicket || !supportNoteDraft.trim() || supportBusy || supportMutationLock.current) return;
    const ticketId=supportTicket.ticket_id;
    const epoch=supportAccessEpoch.current,session=requestRef.current,selection=supportDetailRequest.current;
    const stillCurrent=()=>supportAccessRef.current==="verified"&&epoch===supportAccessEpoch.current&&session===requestRef.current&&selection===supportDetailRequest.current;
    supportMutationLock.current=true;
    setSupportBusy(true);
    setSupportError("");
    try {
      const {data,error: requestError } = await supabase.rpc("add_site_customer_support_internal_note", {
        p_ticket_id: ticketId,
        p_note: supportNoteDraft.trim()
      });
      if(!stillCurrent())return;
      if (requestError||!((Number.isSafeInteger(data)&&data>0)||(typeof data==="string"&&/^[1-9][0-9]*$/.test(data)))) throw new Error("unconfirmed");
      setSupportNoteDraft("");
      try {
        const { data:notes, error: notesError } = await supabase.rpc("list_site_customer_support_internal_notes", {
          p_ticket_id: ticketId
        });
        if(!stillCurrent())return;
        if(notesError||!Array.isArray(notes))throw new Error("unavailable");
        setSupportNotes(notes);
      }catch{
        if(stillCurrent())setSupportError("The note was saved, but the note list could not refresh. Reopen the ticket to view it.");
      }
    } catch {
      if(stillCurrent())setSupportError("The note could not be confirmed. Reopen the ticket and check its notes before retrying.");
    } finally {
      supportMutationLock.current=false;
      setSupportBusy(false);
    }
  };


  useEffect(() => {
    if(status!=="owner"||!verifiedOwnerId){setNotificationCountState(null);lastQueueCountsRef.current=null;return;}
    let active=true,controller=null,timer=null;
    const refreshNotifications=async()=>{
      if(!active||controller)return;
      const request=new AbortController();controller=request;
      timer=setTimeout(()=>request.abort(),10000);
      try{
        const queues=supportAccessQueues(OWNER_NOTIFICATION_QUEUES,supportAccessRef.current);
        const counts=FINANCE_V2_PREVIEW?await readOwnerQueueCounts(supabase, queues,request.signal):await readLegacyOwnerQueueCounts(supabase,queues,request.signal);
        if(!active)return;
        const summary=summarizeOwnerQueueCounts(OWNER_NOTIFICATION_QUEUES,counts),last=lastQueueCountsRef.current;
        if(!summary.unknown&&last?.owner===verifiedOwnerId&&!last.summary.unknown&&summary.total>last.summary.total)setNotificationMessage("Outstanding customer tasks increased to "+summary.total+".");
        lastQueueCountsRef.current={owner:verifiedOwnerId,summary};
        setNotificationCountState({owner:verifiedOwnerId,counts});
      }finally{clearTimeout(timer);controller=null;}
    };
    void refreshNotifications();
    const interval = window.setInterval(() => { void refreshNotifications(); }, 30000);
    return()=>{active=false;controller?.abort();clearTimeout(timer);window.clearInterval(interval);};
  },[status,verifiedOwnerId,notificationRefresh,supportAccess]);

  useEffect(() => {
    if (status !== "owner" || !verifiedOwnerId || !notificationOpen) {setNotificationActivity(null);setNotificationLoading(false);setNotificationError("");return undefined;}
    let active = true,controller=null,timer=null;
    const refreshNotifications = async () => {
      if(!active||controller)return;
      const request=new AbortController();controller=request;timer=setTimeout(()=>request.abort(),10000);
      setNotificationLoading(true);
      setNotificationError("");
      const requests = [];
      if (CUSTOMER_SUPPORT_ENABLED && supportAccessRef.current==="verified") requests.push(supabase.rpc("list_site_customer_support_tickets", { p_status: null, p_limit: 8, p_before: null }));
      else requests.push(Promise.resolve({ data: [], error: null }));
      if (import.meta.env.VITE_SITE_PUBLIC_REVIEWS_ENABLED === "true") {
        requests.push(supabase.rpc("list_site_customer_reviews", { p_status: "pending", p_limit: 8 }));
      } else requests.push(Promise.resolve({ data: [], error: null }));
      if (TEMPLATE_ON_DEMAND_ENABLED) {
        requests.push(supabase.from("consultation_requests").select("id,name,email,status,created_at,request_kind").eq("request_kind", "template-on-demand").order("created_at", { ascending: false }).limit(8));
      } else requests.push(Promise.resolve({ data: [], error: null }));
      const [feedbackResult, reviewsResult, templateRequestsResult] = await Promise.all(requests.map(query => Promise.resolve().then(()=>typeof query.abortSignal==="function"?query.abortSignal(request.signal):query).catch(() => ({data: [], error: true}))));
      clearTimeout(timer);controller=null;
      if (!active) return;
      const feedback = !feedbackResult.error && Array.isArray(feedbackResult.data) ? feedbackResult.data : [];
      const reviews = !reviewsResult.error && Array.isArray(reviewsResult.data) ? reviewsResult.data : [];
      const templateRequests = !templateRequestsResult.error && Array.isArray(templateRequestsResult.data) ? templateRequestsResult.data : [];
      if (feedbackResult.error || reviewsResult.error || templateRequestsResult.error) setNotificationError("Some activity could not be loaded. Check the enabled owner inbox integrations.");
      const recentItems = [
        ...feedback.map(item => ({ id: "feedback:" + item.ticket_id, kind: "feedback", title: item.subject || "Help-page feedback", detail: item.customer_email || "Customer", status: item.status, createdAt: item.created_at, ticketId: item.ticket_id })),
        ...reviews.map(item => ({ id: "review:" + item.review_id, kind: "review", title: "Website review", detail: (item.author_name || "Customer") + " · " + (Number(item.rating) || 0) + "/5 stars", status: item.status || "pending", createdAt: item.created_at, reviewId: item.review_id })),
        ...templateRequests.map(item => ({ id: "template:" + item.id, kind: "template", title: "Custom template request", detail: item.name + " · " + (item.email || "Customer"), status: item.status || "new", createdAt: item.created_at, requestId: item.id }))
      ].sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()).slice(0, 8);
      setNotificationActivity({owner:verifiedOwnerId,items:recentItems});
      setNotificationLoading(false);
    };
    void refreshNotifications();
    const interval = window.setInterval(() => { void refreshNotifications(); }, 30000);
    return () => { active = false; controller?.abort();clearTimeout(timer);window.clearInterval(interval); };
  }, [status, verifiedOwnerId, notificationOpen, notificationRefresh, supportAccess]);

  const supportAccessPrompt = <section className="bhavishya-review-card" aria-label="Private support verification"><h2>{supportAccess==="checking"?"Checking support access":supportAccess==="required"?"Verify to access private support":"Support access could not be verified"}</h2><p>{supportAccess==="checking"?"Checking your current owner session.":supportAccess==="required"?"Private customer messages require an authenticator-verified session. Open Settings & security to verify, then return here.":"Check your connection or owner session and retry. Private messages are not displayed until access is verified."}</p>{supportAccess!=="checking"&&<div className="bhavishya-notification-actions"><button type="button" className="bhavishya-primary" onClick={()=>{setNotificationOpen(false);setDashboardView("security");}}>Open security settings</button><button type="button" className="bhavishya-secondary" onClick={retrySupportAccess}>Retry access check</button></div>}</section>;

  const openNotification = (item) => {
    setNotificationOpen(false);
    closeSupportTicket();
    if (item.kind === "feedback" && CUSTOMER_SUPPORT_ENABLED) { setSupportStatusFilter("all"); setDashboardView("support"); void loadSupportTickets("all"); if (item.ticketId) void openSupportTicket(item.ticketId); }
    else if (item.kind === "review") { setReviewStatusFilter("pending"); setDashboardView("reviews"); void loadCustomerReviews("pending"); }
    else if (item.kind === "template" && TEMPLATE_ON_DEMAND_ENABLED) setDashboardView("template-requests");
  };

  if (status === "checking") {
    return <AccessMessage title="Opening your workspace" message="Verifying your private owner access…" />;
  }

  if (status === "denied" || status === "blocked") {
    return <AccessMessage title="Private access only" message={error} action={<button className="bhavishya-secondary" type="button" onClick={() => { deniedUnauthorisedAccountRef.current = false; void supabase.auth.signOut(); }}>Back to sign in</button> } />;
  }

  if (status === "signed-out") {
    return <main className="bhavishya-shell bhavishya-login-shell">
      <div className="bhavishya-login-layout">
        <section className="bhavishya-login-story" aria-label="BHAVISHYA workspace introduction">
          <span className="bhavishya-login-orbit bhavishya-orbit-one" />
          <span className="bhavishya-login-orbit bhavishya-orbit-two" />
          <div className="bhavishya-login-story-content">
            <span className="bhavishya-login-brand"><span className="bhavishya-mark">B</span><span><strong>BHAVISHYA</strong><small>OWNER WORKSPACE</small></span></span>
            <p className="bhavishya-kicker">YOUR PLATFORM. ONE CLEAR VIEW.</p>
            <h1>Everything important, in one place.</h1>
            <p className="bhavishya-login-story-copy">A private control centre to keep an eye on your websites, subscriptions, customer feedback and support activity.</p>
            <div className="bhavishya-login-points">
              <span><i>✓</i> Live platform overview</span>
              <span><i>✓</i> Customer reviews &amp; support</span>
              <span><i>✓</i> Private owner-only access</span>
            </div>
            <span className="bhavishya-login-decoration" aria-hidden="true">B.</span>
          </div>
        </section>
        <section className="bhavishya-card bhavishya-login" aria-labelledby="bhavishya-title">
          <span className="bhavishya-login-lock" aria-hidden="true"><svg viewBox="0 0 24 24"><rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3"/></svg></span>
          <p className="bhavishya-kicker">WELCOME BACK</p>
          <h2 id="bhavishya-title">Sign in to continue</h2>
          <p className="bhavishya-intro">Enter your owner username and password to open your dashboard.</p>
          <form onSubmit={signInWithUsername}>
            <label htmlFor="bhavishya-username">Username</label>
            <input id="bhavishya-username" name="username" type="text" autoComplete="username" autoCapitalize="none" spellCheck="false" placeholder="Enter your username" value={loginUsername} onChange={(event) => setLoginUsername(event.target.value)} required disabled={busy} />
            <label htmlFor="bhavishya-password">Password</label>
            <input id="bhavishya-password" name="password" type="password" autoComplete="current-password" placeholder="Enter your password" value={loginPassword} onChange={(event) => setLoginPassword(event.target.value)} required disabled={busy} />
            {error ? <p className="bhavishya-error" role="alert">{error}</p> : null}
            <button className="bhavishya-primary" type="submit" disabled={busy || !loginUsername.trim() || !loginPassword}><span>{busy ? "Signing in…" : "Sign in securely"}</span><span aria-hidden="true">→</span></button>
          </form>
          <p className="bhavishya-footnote"><span className="bhavishya-secure-dot" /> Protected owner access · Username: <strong>{OWNER_USERNAME}</strong></p>
        </section>
      </div>
      <p className="bhavishya-login-copyright">BHAVISHYA DASHBOARD <span>·</span> PRIVATE WORKSPACE</p>
    </main>;
  }

  return <main className="bhavishya-dashboard">
    <header className="bhavishya-header">
      <div className="bhavishya-brand"><span className="bhavishya-mark">B</span><div><strong>BHAVISHYA DASHBOARD</strong><small>OWNER CONTROL CENTRE</small></div></div>
      <div className="bhavishya-header-actions">
        <button className="bhavishya-notification-button" type="button" aria-expanded={notificationOpen} aria-label={"Notifications, " + notificationTotal + " verified open items"+(FINANCE_V2_PREVIEW&&refundOpenCount===null?", refund status not verified":"")+(affiliateAttentionEnabled&&affiliateOpenCount===null?", affiliate status not verified":"")+(notificationCountsSummary.unknown?", some inbox counts unverified":"")} title={notificationCountsUnknown?"Some notification counts are unverified":"Notifications"} onClick={() => { setNotificationOpen(value => !value); setNotificationMessage(""); }}><svg className="bhavishya-bell-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/></svg>{notificationTotal > 0 ? <span className="bhavishya-notification-count">{notificationTotal > 99 ? "99+" : notificationTotal}{notificationCountsUnknown?"!":""}</span> : notificationCountsUnknown?<span className="bhavishya-notification-count is-unverified">!</span>:null}</button>
        <button className="bhavishya-signout" type="button" onClick={() => supabase.auth.signOut()}>Sign out</button>
      </div>
    </header>
    {notificationMessage ? <p className="bhavishya-notification-toast" role="status">{notificationMessage}</p> : null}
    {refundAttentionMessage&&<div className="bhavishya-notification-toast" role="status">{refundAttentionMessage} <button type="button" className="bhavishya-secondary" onClick={openRefunds}>Review refunds</button></div>}
    {notificationOpen ? <section className="bhavishya-notification-panel" aria-label="Dashboard notifications"><div className="bhavishya-notification-heading"><div><span className="bhavishya-kicker">LIVE WORKSPACE ACTIVITY</span><strong>Notifications</strong><small>New submissions are checked automatically every 30 seconds.</small></div><div className="bhavishya-notification-heading-actions"><button type="button" className="bhavishya-secondary" onClick={() => {setNotificationRefresh(value => value + 1);refreshRefundAttention();}} disabled={notificationLoading}>{notificationLoading ? "Checking…" : "Refresh"}</button><button type="button" className="bhavishya-notification-close" aria-label="Close notifications" onClick={() => setNotificationOpen(false)}><svg viewBox="0 0 20 20" aria-hidden="true"><path d="m5 5 10 10M15 5 5 15"/></svg></button></div></div><div className="bhavishya-notification-summary">{FINANCE_V2_PREVIEW&&<button className={"bhavishya-refund-notification"+(refundOpenCount>0?" has-attention":"")} type="button" onClick={openRefunds}><strong>{refundOpenCount??"—"}</strong><small>Refund requests · outstanding</small><small>{refundAttention?.error?"Status unverified · open to check access":refundAttention?.data?refundAttention.data.awaitingReview+" awaiting review · "+refundAttention.data.awaitingCompletion+" approved, not completed":"Checking refund status…"}</small><b>Open refunds →</b></button>}{affiliateAttentionEnabled&&<button type="button" className={"bhavishya-refund-notification"+(affiliateOpenCount>0?" has-attention":"")} onClick={openAffiliates}><strong>{affiliateOpenCount??"—"}</strong><small>Affiliate tasks · outstanding</small><small>{affiliateAttention?.error?"Status unverified · open to check access":affiliateAttention?.data?affiliateAttention.data.applications+" applications · "+affiliateAttention.data.destinations+" payout accounts · "+(affiliateAttention.data.earlierWithdrawals+affiliateAttention.data.v2LegacyWithdrawals+affiliateAttention.data.v2NetWithdrawals)+" withdrawal records":"Checking affiliate status…"}</small><b>Open affiliates →</b></button>}{CUSTOMER_SUPPORT_ENABLED&&<button type="button" className={"bhavishya-refund-notification"+(notificationCounts.support>0?" has-attention":"")} onClick={()=>{setNotificationOpen(false);setSupportStatusFilter("all");closeSupportTicket();setDashboardView("support");void loadSupportTickets("all");}}><strong>{notificationCounts.support??"—"}</strong><small>{supportAccess==="verified"?"Open Help feedback":"Private support · verification required"}</small><b>{supportAccess==="verified"?"Open support →":"Check support access →"}</b></button>}{PUBLIC_REVIEWS_ENABLED&&<button type="button" className={"bhavishya-refund-notification"+(notificationCounts.reviews>0?" has-attention":"")} onClick={()=>{setNotificationOpen(false);setReviewStatusFilter("pending");setDashboardView("reviews");void loadCustomerReviews("pending");}}><strong>{notificationCounts.reviews??"—"}</strong><small>Pending site reviews</small><b>Open reviews →</b></button>}{FINANCE_V2_PREVIEW&&<button type="button" className={"bhavishya-refund-notification"+(notificationCounts.reports>0?" has-attention":"")} onClick={()=>{setNotificationOpen(false);setDashboardView("reports");}}><strong>{notificationCounts.reports??"—"}</strong><small>Open website problem reports</small><b>Open reports →</b></button>}{TEMPLATE_ON_DEMAND_ENABLED&&<button type="button" className={"bhavishya-refund-notification"+(notificationCounts.templateRequests>0?" has-attention":"")} onClick={()=>{setNotificationOpen(false);setDashboardView("template-requests");}}><strong>{notificationCounts.templateRequests??"—"}</strong><small>New template requests</small><b>Open requests →</b></button>}</div>{notificationCountsUnknown&&<p className="bhavishya-notification-error" role="status">Some counts are not verified. The bell shows verified items only; open the relevant inbox or refresh.</p>}{notificationError ? <p className="bhavishya-notification-error" role="alert">{notificationError}</p> : null}{notificationLoading && !notificationItems.length ? <p className="bhavishya-notification-empty">Checking for recent activity…</p> : notificationItems.length ? <ul className="bhavishya-notification-list">{notificationItems.map(item => <li key={item.id}><button type="button" className="bhavishya-notification-item" onClick={() => openNotification(item)}><span className={"bhavishya-notification-kind is-" + item.kind}>{item.kind === "feedback" ? "Help" : item.kind === "template" ? "Template" : "Review"}</span><div><strong>{item.title}</strong><small>{item.detail} · {String(item.status || "unknown").replaceAll("_", " ")}</small><time dateTime={item.createdAt}>{item.createdAt ? new Date(item.createdAt).toLocaleString() : "Recently received"}</time></div></button></li>)}</ul> : <p className="bhavishya-notification-empty">No recent submissions in the loaded activity list. Check the outstanding counts above.</p>}<div className="bhavishya-notification-actions">{FINANCE_V2_PREVIEW&&<button type="button" className="bhavishya-primary" onClick={openRefunds}>Open refund requests</button>}<button type="button" className="bhavishya-secondary" onClick={() => { setNotificationOpen(false); setSupportStatusFilter("all"); setDashboardView("reviews"); void loadSupportTickets("all"); void loadCustomerReviews(); }}>Open reviews</button>{CUSTOMER_SUPPORT_ENABLED ? <button type="button" className="bhavishya-secondary" onClick={() => { setNotificationOpen(false); setSupportStatusFilter("new"); closeSupportTicket(); setDashboardView("support"); void loadSupportTickets("new"); }}>Open support inbox</button> : null}{TEMPLATE_ON_DEMAND_ENABLED ? <button type="button" className="bhavishya-secondary" onClick={() => { setNotificationOpen(false); setDashboardView("template-requests"); }}>Open template requests</button> : null}</div></section> : null}
    {passwordSetupNotice ? <p className="bhavishya-success" role="status">{passwordSetupNotice}</p> : null}
    {passwordSetupOpen ? <section className="bhavishya-password-setup" aria-labelledby="bhavishya-password-setup-title">
      <div><p className="bhavishya-kicker">ACCOUNT SECURITY</p><h2 id="bhavishya-password-setup-title">Set your dashboard password</h2><p>Choose a password now. You can then sign in with username <strong>bhavishya</strong> instead of using Google.</p></div>
      <form onSubmit={saveOwnerPassword}>
        <label htmlFor="bhavishya-owner-new-password">New password</label>
        <input id="bhavishya-owner-new-password" type="password" autoComplete="new-password" minLength={12} value={newOwnerPassword} onChange={(event) => setNewOwnerPassword(event.target.value)} required disabled={busy} />
        <label htmlFor="bhavishya-owner-confirm-password">Confirm password</label>
        <input id="bhavishya-owner-confirm-password" type="password" autoComplete="new-password" minLength={12} value={confirmOwnerPassword} onChange={(event) => setConfirmOwnerPassword(event.target.value)} required disabled={busy} />
        {error ? <p className="bhavishya-error" role="alert">{error}</p> : null}
        {passwordSetupNotice ? <p className="bhavishya-password-success" role="status">{passwordSetupNotice}</p> : null}
        <button className="bhavishya-primary" type="submit" disabled={busy || newOwnerPassword.length < 12 || !confirmOwnerPassword}>{busy ? "Saving…" : "Save dashboard password"}</button>
      </form>
    </section> : null}
    <nav className="bhavishya-nav" aria-label="Main dashboard navigation">
      <button className={dashboardView === "overview" ? "is-active" : ""} type="button" aria-pressed={dashboardView === "overview"} onClick={() => setDashboardView("overview")}>Overview</button>
      {FINANCE_V2_PREVIEW&&<button type="button" className={"bhavishya-refund-tab"+(dashboardView==="refunds"?" is-active":"")} aria-pressed={dashboardView==="refunds"} onClick={openRefunds}>Refund requests <span className="bhavishya-refund-tab-count">{refundOpenCount??"—"}</span></button>}
      <button className={dashboardView === "reports" ? "is-active" : ""} type="button" aria-pressed={dashboardView === "reports"} onClick={() => setDashboardView("reports")}>Reports</button>
      <button className={dashboardView === "pricing" ? "is-active" : ""} type="button" aria-pressed={dashboardView === "pricing"} onClick={() => setDashboardView("pricing")}>Pricing</button>
      {FINANCE_V2_PREVIEW && <button type="button" aria-pressed={dashboardView === "payment-verification"} onClick={()=>setDashboardView("payment-verification")}>Payment verification</button>}
      {GROWTH_STUDIO_ENABLED && <button type="button" aria-pressed={dashboardView === "growth"} onClick={()=>setDashboardView("growth")}>Growth Studio</button>}
      <button className={dashboardView === "subscriptions" ? "is-active" : ""} type="button" aria-pressed={dashboardView === "subscriptions"} onClick={() => setDashboardView("subscriptions")}>Subscriptions</button>
      <button className={dashboardView === "reviews" ? "is-active" : ""} type="button" aria-pressed={dashboardView === "reviews"} onClick={() => { setDashboardView("reviews"); setSupportStatusFilter("all"); void loadCustomerReviews(); void loadSupportTickets("all"); }}>Reviews</button>
      {CUSTOMER_SUPPORT_ENABLED ? <button className={dashboardView === "support" ? "is-active" : ""} type="button" aria-pressed={dashboardView === "support"} onClick={() => { setDashboardView("support"); void loadSupportTickets(); }}>Support inbox</button> : null}
      {TEMPLATE_ON_DEMAND_ENABLED ? <button className={dashboardView === "template-requests" ? "is-active" : ""} type="button" aria-pressed={dashboardView === "template-requests"} onClick={() => setDashboardView("template-requests")}>Template requests</button> : null}
      {["websites","customers","billing","templates","health","security"].map(view => <button key={view} className={dashboardView === view ? "is-active" : ""} type="button" aria-pressed={dashboardView === view} onClick={() => { setNotificationOpen(false); closeSupportTicket(); setDashboardView(view); }}>{({websites:"Websites",customers:"Customers",billing:"Billing",templates:"Templates",health:"System health",security:"Security"})[view]}</button>)}
      {AFFILIATE_OPERATOR_ENABLED ? <button className={dashboardView === "affiliates" ? "is-active" : ""} type="button" aria-pressed={dashboardView === "affiliates"} onClick={openAffiliates}>Affiliates{affiliateAttentionEnabled&&<span className="bhavishya-refund-tab-count">{affiliateOpenCount??"—"}</span>}</button> : null}
    </nav>
    {dashboardView === "overview" ? (
      <section className="bhavishya-overview" aria-labelledby="bhavishya-overview-title">
        <div className="bhavishya-welcome bhavishya-overview-welcome">
          <div><p className="bhavishya-kicker">YOUR PLATFORM AT A GLANCE</p><h1 id="bhavishya-overview-title">Good to have you sir.</h1><p>Manage the important parts of Bring My Web from one calm, private workspace.</p></div>
          <span className="bhavishya-status"><i /> Owner session verified</span>
        </div>
        {FINANCE_V2_PREVIEW&&<section className="bhavishya-priority-area" aria-label="Financial tasks and customer insights">
          <div className="bhavishya-priority-heading"><div><p className="bhavishya-kicker">PRIORITY WORK</p><h2>Needs your attention</h2></div><span>Test Mode</span></div>
          <button type="button" className={"bhavishya-refund-priority"+(refundOpenCount>0?" has-attention":"")} onClick={openRefunds}><div><small>Customer payment support</small><strong>Refund requests</strong><span>{refundAttention?.error?"Status unverified · open to check access":refundAttention?.data?refundAttention.data.awaitingReview+" awaiting review · "+refundAttention.data.awaitingCompletion+" approved, not completed":"Checking refund requests…"}</span></div><div><b>{refundOpenCount??"—"}</b><span>Open queue →</span></div></button>
          {affiliateAttentionEnabled&&<button type="button" className={"bhavishya-refund-priority"+(affiliateOpenCount>0?" has-attention":"")} onClick={openAffiliates}><div><small>Partner programme · Test Mode</small><strong>Affiliate reviews</strong><span>{affiliateAttention?.error?"Status unverified · open to check access":affiliateAttention?.data?affiliateAttention.data.applications+" applications · "+affiliateAttention.data.destinations+" payout accounts · "+(affiliateAttention.data.earlierWithdrawals+affiliateAttention.data.v2LegacyWithdrawals+affiliateAttention.data.v2NetWithdrawals)+" withdrawal records":"Checking affiliate tasks…"}</span></div><div><b>{affiliateOpenCount??"—"}</b><span>Open reviews →</span></div></button>}
          <div className="bhavishya-priority-links">
           <button type="button" onClick={()=>setDashboardView("financial-review")}><strong>Financial review</strong><small>Investigations &amp; payment evidence →</small></button>
           <button type="button" onClick={()=>setDashboardView("customer-insights")}><strong>Customer insights</strong><small>Discovery and verified payment statistics →</small></button>
           <button type="button" onClick={()=>setDashboardView("billing-retention")}><strong>Billing privacy &amp; retention</strong><small>Review protected records →</small></button>
          </div>
        </section>}
        <section className="bhavishya-metrics" aria-label="Live platform summary">
          <article className="bhavishya-metric"><span className="bhavishya-metric-icon">⌂</span><span className="bhavishya-metric-label">Websites</span><strong>{platformSummary.totalWebsites ?? "—"}</strong><small>Owner-authorized inventory</small></article>
          <article className="bhavishya-metric"><span className="bhavishya-metric-icon">♙</span><span className="bhavishya-metric-label">Customers with websites</span><strong>{platformSummary.customersWithWebsites ?? "—"}</strong><small>Distinct website owners</small></article>
          <article className="bhavishya-metric"><span className="bhavishya-metric-icon">▣</span><span className="bhavishya-metric-label">Published websites</span><strong>{platformSummary.publishedWebsites ?? "—"}</strong><small>Currently public</small></article>
          <article className="bhavishya-metric"><span className="bhavishya-metric-icon">◷</span><span className="bhavishya-metric-label">Active trials</span><strong>{platformSummary.activeTrials ?? "—"}</strong><small>Trial entitlements</small></article>
          <article className="bhavishya-metric"><span className="bhavishya-metric-icon">₹</span><span className="bhavishya-metric-label">Paid websites</span><strong>{platformSummary.paidWebsites ?? "—"}</strong><small>Paid or paid-paused plans</small></article>
          <article className="bhavishya-metric"><span className="bhavishya-metric-icon">!</span><span className="bhavishya-metric-label">Needs review</span><strong>{platformSummary.needsReview ?? "—"}</strong><small>Requires reconciliation</small></article>
        </section>
        <p className="bhavishya-data-note" role="status">{platformSummary.error || (platformSummary.updatedAt ? "Live data · auto-refreshes every 30 seconds." : "Connecting to owner-authorized platform data…")}</p>
        <div className="bhavishya-section-heading"><div><p className="bhavishya-kicker">WORKSPACE</p><h2>Quick access</h2></div><span>Choose a workspace area</span></div>
        <div className="bhavishya-module-grid">
          <button type="button" className="bhavishya-module-tile bhavishya-module-ready" onClick={() => setDashboardView("pricing")}><span className="bhavishya-tile-icon">₹</span><span className="bhavishya-tile-copy"><strong>Pricing &amp; publishing plans</strong><small>Create plans, change prices and check Razorpay Test Mode</small></span><span className="bhavishya-tile-status">Manage pricing</span></button>
          {FINANCE_V2_PREVIEW && <button type="button" className="bhavishya-module-tile bhavishya-module-ready" onClick={()=>setDashboardView("payment-verification")}><span className="bhavishya-tile-icon">✓</span><span className="bhavishya-tile-copy"><strong>Payment verification</strong><small>Check Razorpay connection and unresolved test orders</small></span><span className="bhavishya-tile-status">Read only</span></button>}
          <button type="button" className="bhavishya-module-tile bhavishya-module-ready" onClick={() => setDashboardView("reports")}><span className="bhavishya-tile-icon">⌁</span><span className="bhavishya-tile-copy"><strong>Website problem reports</strong><small>Review issues reported on published websites</small></span><span className="bhavishya-tile-status">Preview</span></button>
          <button type="button" className="bhavishya-module-tile bhavishya-module-ready" onClick={() => setDashboardView("websites")}><span className="bhavishya-tile-icon">⌂</span><span className="bhavishya-tile-copy"><strong>Websites</strong><small>Browse verified website inventory and public status</small></span><span className="bhavishya-tile-status">Open inventory</span></button>
          <button type="button" className="bhavishya-module-tile bhavishya-module-ready" onClick={() => setDashboardView("customers")}><span className="bhavishya-tile-icon">♙</span><span className="bhavishya-tile-copy"><strong>Customers</strong><small>Browse website owners and their associated sites</small></span><span className="bhavishya-tile-status">Open inventory</span></button>
          <button type="button" className="bhavishya-module-tile bhavishya-module-ready" onClick={() => setDashboardView("subscriptions")}><span className="bhavishya-tile-icon">◷</span><span className="bhavishya-tile-copy"><strong>Website subscriptions</strong><small>Trials, paid plans, expiry countdowns and in-app reminders</small></span><span className="bhavishya-tile-status">Owner monitor</span></button>
          <button type="button" className="bhavishya-module-tile bhavishya-module-ready" onClick={() => setDashboardView("templates")}><span className="bhavishya-tile-icon">◈</span><span className="bhavishya-tile-copy"><strong>Template manager</strong><small>Installed template catalogue and build status</small></span><span className="bhavishya-tile-status">Open catalogue</span></button>
          {TEMPLATE_ON_DEMAND_ENABLED ? <button type="button" className="bhavishya-module-tile bhavishya-module-ready" onClick={() => setDashboardView("template-requests")}><span className="bhavishya-tile-icon">▤</span><span className="bhavishya-tile-copy"><strong>Template on Demand</strong><small>Custom-template requests, free consultation preferences and progress</small></span><span className="bhavishya-tile-status">Open inbox</span></button> : null}
          {AFFILIATE_OPERATOR_ENABLED ? <button type="button" className="bhavishya-module-tile bhavishya-module-ready" onClick={() => setDashboardView("affiliates")}><span className="bhavishya-tile-icon">↗</span><span className="bhavishya-tile-copy"><strong>Affiliate management</strong><small>Review applications and payout records</small></span><span className="bhavishya-tile-status">Owner review</span></button> : null}
          <button type="button" className="bhavishya-module-tile bhavishya-module-ready" onClick={() => setDashboardView("billing")}><span className="bhavishya-tile-icon">◇</span><span className="bhavishya-tile-copy"><strong>Billing</strong><small>Review paid plans and recorded payment dates</small></span><span className="bhavishya-tile-status">Owner monitor</span></button>
          <button type="button" className="bhavishya-module-tile bhavishya-module-ready" onClick={() => { setDashboardView("reviews"); setSupportStatusFilter("all"); void loadCustomerReviews(); void loadSupportTickets("all"); }}><span className="bhavishya-tile-icon">♡</span><span className="bhavishya-tile-copy"><strong>Customer Reviews</strong><small>Read ratings and moderate submitted reviews</small></span><span className="bhavishya-tile-status">Open inbox</span></button>
          {CUSTOMER_SUPPORT_ENABLED ? <button type="button" className="bhavishya-module-tile bhavishya-module-ready" onClick={() => { setDashboardView("support"); void loadSupportTickets(); }}><span className="bhavishya-tile-icon">♡</span><span className="bhavishya-tile-copy"><strong>Customer Help &amp; Feedback</strong><small>Private customer support tickets and internal notes</small></span><span className="bhavishya-tile-status">Open inbox</span></button> : null}
          <button type="button" className="bhavishya-module-tile bhavishya-module-ready" onClick={() => setDashboardView("health")}><span className="bhavishya-tile-icon">⌁</span><span className="bhavishya-tile-copy"><strong>System health</strong><small>Verified owner service connection</small></span><span className="bhavishya-tile-status">Check status</span></button>
          <button type="button" className="bhavishya-module-tile bhavishya-module-ready" onClick={() => setDashboardView("security")}><span className="bhavishya-tile-icon">⚙</span><span className="bhavishya-tile-copy"><strong>Settings & security</strong><small>Session assurance and authenticator status</small></span><span className="bhavishya-tile-status">Open settings</span></button>
        </div>
        <p className="bhavishya-data-note">Only counts returned by the owner-authorized inventory service are displayed. No sample or estimated customer data is used.</p>
      </section>

    ) : ["templates", "health", "security"].includes(dashboardView) ? (
      <section className="bhavishya-overview"><button type="button" className="bhavishya-back" onClick={() => setDashboardView("overview")}>← Back to overview</button>{dashboardView === "templates" ? <OwnerTemplateCatalogue/> : dashboardView === "security" ? <OwnerSecurityStatus key={verifiedOwnerId} supabase={supabase} ownerId={verifiedOwnerId}/> : <OwnerServiceStatus summary={platformSummary} onRefresh={() => setSummaryRefresh(v => v+1)}/>}</section>
    ) : dashboardView === "refunds" && FINANCE_V2_PREVIEW ? (
      <section className="bhavishya-overview"><button type="button" className="bhavishya-back" onClick={()=>setDashboardView("overview")}>← Back to overview</button><OwnerFinanceAccess key={verifiedOwnerId} client={supabase}><OwnerRefundWorkspace client={supabase} attention={refundAttention} onQueueChange={refreshRefundAttention}/></OwnerFinanceAccess></section>
    ) : ["financial-review","customer-insights","billing-retention"].includes(dashboardView)&&FINANCE_V2_PREVIEW ? (
      <section className="bhavishya-overview"><button type="button" className="bhavishya-back" onClick={()=>setDashboardView("overview")}>← Back to overview</button><OwnerFinanceAccess key={verifiedOwnerId} client={supabase}>{dashboardView==="financial-review"?<FinanceReviewCentre client={supabase} showRefundQueue={false}/>:dashboardView==="customer-insights"?<OwnerDiscoverySummary client={supabase}/>:<OwnerBillingRetention client={supabase}/>}</OwnerFinanceAccess></section>
    ) : dashboardView === "growth" && GROWTH_STUDIO_ENABLED ? (
      <section className="bhavishya-overview"><button type="button" className="bhavishya-back" onClick={()=>setDashboardView("overview")}>← Back to overview</button><OwnerFinanceAccess key={verifiedOwnerId} client={supabase}><GrowthStudio client={supabase} onManageCurrentPricing={FINANCE_V2_PREVIEW?()=>setDashboardView("pricing"):undefined} onManageCurrentAffiliates={FINANCE_V2_PREVIEW&&AFFILIATE_OPERATOR_ENABLED?()=>setDashboardView("affiliates"):undefined}/></OwnerFinanceAccess></section>
    ) : dashboardView === "payment-verification" && FINANCE_V2_PREVIEW ? (
      <section className="bhavishya-overview"><button type="button" className="bhavishya-back" onClick={()=>setDashboardView("overview")}>← Back to overview</button><OwnerFinanceAccess key={verifiedOwnerId} client={supabase}><FinanceLegacyOrderDiagnostic client={supabase}/></OwnerFinanceAccess></section>
    ) : dashboardView === "pricing" ? (
      <section className="bhavishya-overview"><button type="button" className="bhavishya-back" onClick={() => setDashboardView("overview")}>← Back to overview</button><OwnerFinanceAccess key={verifiedOwnerId} client={supabase}><FinanceAdvancedControls client={supabase} includePlans includeAffiliateTools={!FINANCE_V2_PREVIEW}/></OwnerFinanceAccess></section>
    ) : dashboardView === "affiliates" && AFFILIATE_OPERATOR_ENABLED ? (
      <section className="bhavishya-overview"><button type="button" className="bhavishya-back" onClick={() => setDashboardView("overview")}>← Back to overview</button><AffiliateOperatorPanel key={verifiedOwnerId} supabase={supabase} userId={verifiedOwnerId} enabled={status === "owner" && Boolean(verifiedOwnerId)} financeV2={FINANCE_V2_PREVIEW}/></section>
    ) : ["subscriptions", "websites", "customers", "billing"].includes(dashboardView) ? (
      <WebsiteSubscriptionsPanel key={dashboardView} viewMode={dashboardView} initialFilter={dashboardView === "billing" ? "paid" : "all"} />
    ) : dashboardView === "template-requests" && TEMPLATE_ON_DEMAND_ENABLED ? (
      <TemplateRequestsPanel />
    ) : dashboardView === "reviews" ? (
      <section className="bhavishya-reports bhavishya-review-inbox" aria-labelledby="bhavishya-reviews-title">
        <button className="bhavishya-back" type="button" onClick={() => setDashboardView("overview")}>← Back to overview</button>
        <div className="bhavishya-reports-heading"><div><p className="bhavishya-kicker">CUSTOMER TRUST</p><h1 id="bhavishya-reviews-title">Reviews &amp; Feedback</h1><p>New reviews stay private until you approve them. Only approved reviews appear on published websites.</p></div><span className="bhavishya-preview-label">OWNER MODERATION</span></div>
        {CUSTOMER_SUPPORT_ENABLED ? <section className="bhavishya-platform-feedback" aria-label="Help-page feedback submissions"><div className="bhavishya-section-heading"><div><p className="bhavishya-kicker">PLATFORM FEEDBACK</p><h2>Help-page reviews &amp; messages</h2></div><span>{supportAccess==="verified"&&!supportError?supportTickets.filter(ticket => ticket.category === "general_feedback").length+" submission(s)":"—"}</span></div><p>Ratings and feedback sent through the website Help page appear here. These are separate from reviews left on individual published websites.</p>{supportAccess!=="verified"?supportAccessPrompt:<>{supportError ? <p className="bhavishya-error" role="alert">{supportError}</p> : null}{supportTickets.filter(ticket => ticket.category === "general_feedback").length ? <div className="bhavishya-support-list">{supportTickets.filter(ticket => ticket.category === "general_feedback").map(ticket => <button type="button" key={ticket.ticket_id} disabled={supportBusy} className={supportTicket?.ticket_id === ticket.ticket_id ? "is-selected" : ""} onClick={() => void openSupportTicket(ticket.ticket_id)}><strong>{ticket.subject}</strong><span>{ticket.customer_email}</span><small>{ticket.status.replaceAll("_", " ")} · {new Date(ticket.created_at).toLocaleString()}</small></button>)}</div> : !supportError&&!supportListBusy?<p>No Help-page feedback submissions found.</p>:null}{supportTicket?.category === "general_feedback" ? <article className="bhavishya-review-card"><strong>{supportTicket.subject}</strong><small>{supportTicket.customer_email} · {new Date(supportTicket.created_at).toLocaleString()}</small><p>{supportTicket.message}</p></article> : null}</>}</section> : null}
        {import.meta.env.VITE_SITE_PUBLIC_REVIEWS_ENABLED !== "true" ? <div className="bhavishya-report-empty"><h2>Review moderation is not activated</h2><p>The review interface is ready in Preview source. The isolated SQL proposal must be reviewed and approved before customer submissions or moderation can go live.</p></div> : <>
          <div className="bhavishya-support-toolbar"><label>Review status<select value={reviewStatusFilter} onChange={event => {setReviewStatusFilter(event.target.value);void loadCustomerReviews(event.target.value);}}><option value="pending">Pending approval</option><option value="approved">Approved</option><option value="rejected">Rejected</option><option value="all">All reviews</option></select></label><button type="button" className="bhavishya-secondary" disabled={reviewBusy} onClick={() => void loadCustomerReviews()}>Refresh reviews</button></div>
          {reviewError ? <p className="bhavishya-error" role="alert">{reviewError}</p> : null}
          <div className="bhavishya-review-list">
            {reviewBusy && !customerReviews.length ? <p>Loading reviews…</p> : customerReviews.length ? customerReviews.map(review => <article className="bhavishya-review-card" key={review.review_id}>
              <div className="bhavishya-review-card__top"><div><strong>{review.author_name}</strong><small>{review.author_email} · {review.project_name || review.site_slug}</small></div><span className={"bhavishya-demo-status status-"+review.status}>{review.status}</span></div>
              <div className="bhavishya-review-stars" aria-label={review.rating+" out of 5 stars"}>{"★".repeat(Number(review.rating)||0)}{"☆".repeat(5-(Number(review.rating)||0))}</div>
              <p>{review.review_text}</p><small>{review.site_slug} · {new Date(review.created_at).toLocaleString()}</small>
              {review.status === "pending" ? <div className="bhavishya-review-actions"><button type="button" className="bhavishya-primary" disabled={reviewBusy} onClick={() => void moderateCustomerReview(review.review_id,"approved")}>Approve &amp; publish</button><button type="button" className="bhavishya-secondary" disabled={reviewBusy} onClick={() => void moderateCustomerReview(review.review_id,"rejected")}>Reject</button></div> : null}
            </article>) : <div className="bhavishya-report-empty"><h2>No reviews in this view</h2><p>New customer reviews will appear here for moderation.</p></div>}
          </div>
        </>}
      </section>
    ) : dashboardView === "reports" ? (
      <section className="bhavishya-reports" aria-labelledby="bhavishya-reports-title">
        <button className="bhavishya-back" type="button" onClick={() => setDashboardView("overview")}>← Back to overview</button>
        <div className="bhavishya-reports-heading"><div><p className="bhavishya-kicker">SUPPORT</p><h1 id="bhavishya-reports-title">Website problem reports</h1><p>Review privately stored website problem reports. Public submission is a separate release.</p></div><span className="bhavishya-preview-label">OWNER ONLY</span></div>
        {FINANCE_V2_PREVIEW?<OwnerProblemReports key={verifiedOwnerId} client={supabase} onQueueChange={()=>setNotificationRefresh(v=>v+1)}/>:<div className="bhavishya-report-empty">
          <span className="bhavishya-empty-icon" aria-hidden="true">✧</span>
          <h2>Your report inbox is being prepared</h2>
          <p>No reports are being collected yet. This screen is a design preview only; there is no submission or storage behind it.</p>
          <ul><li>Website not loading</li><li>Broken link or button</li><li>Display or layout issue</li><li>Form or enquiry issue</li><li>Something else</li></ul>
        </div>}
      </section>
    ) : (
      CUSTOMER_SUPPORT_ENABLED ? <section className="bhavishya-reports bhavishya-support-inbox" aria-labelledby="bhavishya-support-title">
        <button className="bhavishya-back" type="button" onClick={() => { closeSupportTicket(); setDashboardView("overview"); }}>← Back to overview</button>
        <div className="bhavishya-reports-heading"><div><p className="bhavishya-kicker">PRIVATE CUSTOMER SUPPORT</p><h1 id="bhavishya-support-title">Customer Help &amp; Feedback</h1><p>Customer messages and private team notes. Access is checked again by each server action.</p></div><span className="bhavishya-preview-label">OWNER ONLY</span></div>
        {supportAccess!=="verified"?supportAccessPrompt:<>
          <div className="bhavishya-support-toolbar">
            <label>Ticket status
              <select value={supportStatusFilter} disabled={supportBusy} onChange={(event) => { setSupportStatusFilter(event.target.value); void loadSupportTickets(event.target.value); }}>
                <option value="new">New</option><option value="in_progress">In progress</option><option value="resolved">Resolved</option><option value="closed">Closed</option><option value="all">All tickets</option>
              </select>
            </label>
            <button type="button" className="bhavishya-secondary" disabled={supportBusy} onClick={() => void loadSupportTickets()}>Refresh inbox</button>
          </div>
          {supportError ? <p className="bhavishya-error" role="alert">{supportError}</p> : null}
          {INTELLIGENCE_ENABLED&&verifiedOwnerId&&<OwnerSupportIntelligence key={verifiedOwnerId} client={supabase} ownerId={verifiedOwnerId} disabled={supportBusy} onOpen={openSupportTicket}/>}
          {SUPPORT_THREADS_ENABLED&&verifiedOwnerId&&<SupportActivity key={verifiedOwnerId} client={supabase} accountId={verifiedOwnerId} disabled={supportBusy} onOpen={openSupportTicket}/>}
          <div className="bhavishya-support-layout">
            <section className="bhavishya-support-list" aria-label="Support tickets">
              {supportBusy && !supportTickets.length ? <p>Loading private inbox…</p> : supportTickets.length ? supportTickets.map((ticket) => <button type="button" key={ticket.ticket_id} className={supportTicket?.ticket_id === ticket.ticket_id ? "is-selected" : ""} disabled={supportMutationBusy} onClick={() => void openSupportTicket(ticket.ticket_id)}><strong>{ticket.subject}</strong><span>{ticket.customer_email}</span><small>{ticket.project_name || "General question"} · {ticket.status.replaceAll("_", " ")}</small></button>) : supportError?null:<p>No tickets in this view.</p>}
            </section>
            <section className="bhavishya-support-detail" aria-label="Selected support ticket">
              {supportTicket ? <>
                <p className="bhavishya-kicker">{supportTicket.category.replaceAll("_", " ")}</p>
                <h2>{supportTicket.subject}</h2>
                <p className="bhavishya-support-customer">{supportTicket.customer_email} · {supportTicket.project_name || "General question"}{supportTicket.project_slug ? " · " + supportTicket.project_slug : ""}</p>
                <p className="bhavishya-support-message">{supportTicket.message}</p>
                <label>Update status
                  <select value={supportTicket.status} disabled={supportBusy} onChange={(event) => void updateSupportStatus(event.target.value)}>
                    {[["new","New"],["in_progress","In progress"],["resolved","Resolved"],["closed","Closed"]].map(([value,label])=><option key={value} value={value} disabled={["resolved","closed"].includes(supportTicket.status)&&value!==supportTicket.status&&value!=="in_progress"}>{label}</option>)}
                  </select>
                </label>
                {SUPPORT_THREADS_ENABLED&&verifiedOwnerId&&<SupportThread key={verifiedOwnerId+":"+supportTicket.ticket_id} client={supabase} accountId={verifiedOwnerId} ticketId={supportTicket.ticket_id} owner statusHint={supportTicket.status}/>}
                <h3>Internal notes (BHAVISHYA only)</h3>
                <ul className="bhavishya-support-notes">{supportNotes.map((note) => <li key={note.note_id}><p>{note.note}</p><small>{note.author_email || "Owner"} · {note.created_at}</small></li>)}</ul>
                <form onSubmit={addSupportInternalNote}><label htmlFor="bhavishya-support-note">Add internal note</label><textarea id="bhavishya-support-note" rows={3} maxLength={2000} value={supportNoteDraft} onChange={(event) => setSupportNoteDraft(event.target.value)} disabled={supportBusy}/><button className="bhavishya-primary" type="submit" disabled={supportBusy || !supportNoteDraft.trim()}>Save internal note</button></form>
              </> : <p role="status">{supportDetailBusy ? "Loading selected ticket…" : "Select a ticket to review its private details."}</p>}
            </section>
          </div>
        </>}
      </section> : <section className="bhavishya-report-empty" role="status"><h2>Customer support is not activated</h2><p>This private inbox remains unavailable until its Production release gates are approved.</p></section>
    )}
    <footer className="bhavishya-footer">BHAVISHYA · PRIVATE ACCESS</footer>
  </main>;
}
