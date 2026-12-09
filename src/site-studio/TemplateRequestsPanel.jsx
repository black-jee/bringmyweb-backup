import React, { useCallback, useEffect, useState } from "react";
import { supabase } from "../services/supabase/client.js";

const STATUS_OPTIONS = [
  ["new", "New request"], ["contacted", "Contacted"], ["qualified", "Qualified"], ["quoted", "Quote prepared"], ["scheduled", "Call scheduled"],
  ["completed", "Call completed"], ["template_in_progress", "Template in progress"],
  ["published", "Added to gallery"], ["closed", "Closed"]
];
const statusLabel = (value) => STATUS_OPTIONS.find(([key]) => key === value)?.[1] || String(value || "New").replaceAll("_", " ");
const prettyList = (values, fallback) => Array.isArray(values) && values.length
  ? values.map((value) => value === "any-day" ? "Any day" : value === "all-time" ? "All time / Flexible" : String(value).replace(/^\w/, (letter) => letter.toUpperCase())).join(", ")
  : fallback;
const dateLabel = (value) => value ? new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(value)) : "Date unavailable";
const projectLabel = (value) => String(value || "Custom template").replaceAll("-", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
const toLocalInputValue = (value) => { if (!value) return ""; const date = new Date(value); if (Number.isNaN(date.getTime())) return ""; const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000); return local.toISOString().slice(0, 16); };

export default function TemplateRequestsPanel() {
  const [durationDrafts, setDurationDrafts] = useState({});
  const [requests, setRequests] = useState([]);
  const [filter, setFilter] = useState("new");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");
  const [updatedAt, setUpdatedAt] = useState(null);
  const [callTimeDrafts, setCallTimeDrafts] = useState({});

  const loadRequests = useCallback(async () => {
    setError("");
    try {
      const { data, error: requestError } = await supabase.from("consultation_requests")
        .select("id,name,email,phone,contact_preference,project_type,request_kind,requirements,preferred_days,preferred_time_windows,preferred_time,timezone,consultation_duration_minutes,confirmed_call_at,status,created_at,updated_at")
        .order("created_at", { ascending: false }).limit(100);
      if (requestError) {
        setError("Template requests are not available yet. The consultation database update must be applied before this inbox can load.");
        return;
      }
      setRequests(Array.isArray(data) ? data : []);
      setCallTimeDrafts((current) => Object.fromEntries((Array.isArray(data) ? data : []).map((item) => [item.id, current[item.id] ?? toLocalInputValue(item.confirmed_call_at)])));
      setUpdatedAt(new Date().toISOString());
    } catch {
      setError("The template request inbox could not refresh. Please check your connection and try again.");
    }
  }, []);

  useEffect(() => {
    let active = true;
    const refresh = async () => {
      if (!active) return;
      await loadRequests();
      if (active) setLoading(false);
    };
    void refresh();
    const timer = window.setInterval(() => { void refresh(); }, 30000);
    return () => { active = false; window.clearInterval(timer); };
  }, [loadRequests]);

  const updateStatus = async (id, nextStatus) => {
    if (!STATUS_OPTIONS.some(([value]) => value === nextStatus) || busyId) return;
    setBusyId(id);
    setError("");
    try {
      const { data, error: updateError } = await supabase.from("consultation_requests")
        .update({ status: nextStatus }).eq("id", id).select("id,status").single();
      if (updateError || !data) setError("The request status could not be updated. Please refresh and try again.");
      else setRequests((current) => current.map((item) => item.id === id ? { ...item, status: data.status, updated_at: new Date().toISOString() } : item));
    } catch {
      setError("The request status could not be updated. Please try again.");
    } finally {
      setBusyId("");
    }
  };

  const confirmCallTime = async (request) => {
    const value = callTimeDrafts[request.id] || "";
    const timestamp = new Date(value);
    if (!value || Number.isNaN(timestamp.getTime()) || timestamp.getTime() <= Date.now()) {
      setError("Choose a valid future date and time before confirming the call.");
      return;
    }
    setBusyId(request.id);
    setError("");
    const confirmedCallAt = timestamp.toISOString();
    try {
      const { data, error: updateError } = await supabase.from("consultation_requests")
        .update({ status: "scheduled", confirmed_call_at: confirmedCallAt, consultation_duration_minutes: durationDrafts[request.id] ?? request.consultation_duration_minutes })
        .eq("id", request.id).select("id,status,confirmed_call_at,consultation_duration_minutes").single();
      if (updateError || !data) setError("The call time could not be confirmed. Please check the Preview database update and try again.");
      else setRequests((current) => current.map((item) => item.id === request.id ? { ...item, status: data.status, confirmed_call_at: data.confirmed_call_at, consultation_duration_minutes: data.consultation_duration_minutes } : item));
    } catch {
      setError("The call time could not be confirmed. Please try again.");
    } finally {
      setBusyId("");
    }
  };

  const visible = requests.filter((item) => filter === "all" || item.status === filter);
  const newCount = requests.filter((item) => item.status === "new").length;

  return <section className="bhavishya-reports bhavishya-template-requests" aria-labelledby="bhavishya-template-requests-title">
    <button className="bhavishya-back" type="button" onClick={() => window.dispatchEvent(new Event("bhavishya:subscriptions-back"))}>← Back to overview</button>
    <div className="bhavishya-reports-heading"><div><p className="bhavishya-kicker">TEMPLATE ON DEMAND</p><h1 id="bhavishya-template-requests-title">Custom template requests</h1><p>Review each customer’s requirements, confirm a free introductory call, and track the template through to the gallery.</p></div><span className="bhavishya-preview-label">{newCount} NEW</span></div>
    <div className="bhavishya-template-request-toolbar">
      <div className="bhavishya-template-request-filters" aria-label="Filter template requests">
        {[["new","New"],["contacted","Contacted"],["qualified","Qualified"],["quoted","Quote prepared"],["scheduled","Scheduled"],["completed","Completed"],["template_in_progress","In progress"],["published","In gallery"],["closed","Closed"],["all","All"]].map(([value,label]) => <button key={value} type="button" className={filter === value ? "is-active" : ""} aria-pressed={filter === value} onClick={() => setFilter(value)}>{label}{value === "new" ? " (" + newCount + ")" : ""}</button>)}
      </div>
      <button className="bhavishya-secondary" type="button" onClick={() => { setLoading(true); void loadRequests().finally(() => setLoading(false)); }}>Refresh</button>
    </div>
    {error ? <p className="bhavishya-error" role="alert">{error}</p> : null}
    {loading ? <p className="bhavishya-data-note">Loading customer requests…</p> : visible.length ? <div className="bhavishya-template-request-list">
      {visible.map((request) => <article className="bhavishya-template-request-card" key={request.id}>
        <div className="bhavishya-template-request-top"><div><p className="bhavishya-kicker">REQUEST · {String(request.id).slice(0,8).toUpperCase()}</p><h2>{request.name}</h2><p>{projectLabel(request.project_type)}</p></div><span className={"bhavishya-template-request-status is-" + request.status}>{statusLabel(request.status)}</span></div>
        <div className="bhavishya-template-request-contact"><a href={"mailto:" + request.email}>{request.email}</a>{request.phone ? <a href={(request.contact_preference === "whatsapp" ? "https://wa.me/" : "tel:") + request.phone.replace(/[^\d+]/g, "")}>{request.phone} · {request.contact_preference || "phone"}</a> : null}</div>
        <div className="bhavishya-template-request-details"><div><strong>Available days</strong><span>{prettyList(request.preferred_days, "Not provided")}</span></div><div><strong>Time preference</strong><span>{prettyList(request.preferred_time_windows, request.preferred_time || "Not provided")}</span></div><div><strong>Time zone</strong><span>{request.timezone || "Not specified"}</span></div><div><strong>Consultation</strong><span>{request.consultation_duration_minutes || 30} minutes · Free · Manual confirmation</span></div></div>
        <div className="bhavishya-template-request-requirements"><strong>What they need</strong><p>{request.requirements}</p></div>
        <div className="bhavishya-template-call-confirm"><div><strong>Confirm the call</strong><small>{request.confirmed_call_at ? "Confirmed for " + dateLabel(request.confirmed_call_at) : "Not booked yet · choose a mutually agreed time after contacting the customer"}</small></div><div className="bhavishya-template-call-controls"><label>Call duration<select value={durationDrafts[request.id] ?? request.consultation_duration_minutes} onChange={(event) => setDurationDrafts((current) => ({ ...current, [request.id]: Number(event.target.value) }))}><option value={15}>15 minutes</option><option value={30}>30 minutes</option></select></label><input aria-label={"Confirmed call time for " + request.name} type="datetime-local" min={toLocalInputValue(new Date().toISOString())} value={callTimeDrafts[request.id] ?? toLocalInputValue(request.confirmed_call_at)} onChange={(event) => setCallTimeDrafts((current) => ({ ...current, [request.id]: event.target.value }))}/><button type="button" className="bhavishya-secondary" disabled={busyId === request.id || !callTimeDrafts[request.id]} onClick={() => void confirmCallTime(request)}>{busyId === request.id ? "Saving…" : request.confirmed_call_at ? "Update confirmed time" : "Confirm call time"}</button></div></div>
        <div className="bhavishya-template-request-footer"><small>Submitted {dateLabel(request.created_at)}</small><label>Update progress<select aria-label={"Update status for " + request.name} value={request.status} disabled={busyId === request.id} onChange={(event) => void updateStatus(request.id,event.target.value)}>{STATUS_OPTIONS.map(([value,label]) => <option key={value} value={value} disabled={value === "scheduled" && !request.confirmed_call_at}>{label}</option>)}</select></label></div>
      </article>)}
    </div> : <div className="bhavishya-empty"><h2>No requests in this view</h2><p>New custom-template requests will appear here as soon as customers submit the form.</p></div>}
    <p className="bhavishya-data-note">{updatedAt ? "Last refreshed " + dateLabel(updatedAt) + " · Automatically refreshes every 30 seconds." : "Private owner inbox. Customer contact details and requirements are not public."}</p>
  </section>;
}
