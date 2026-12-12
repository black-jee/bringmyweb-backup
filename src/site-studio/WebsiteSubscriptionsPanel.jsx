import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "../services/supabase/client.js";

const FILTERS = [
  ["all", "All websites"],
  ["trialing", "Trials"],
  ["paid", "Paid"],
  ["expiring", "Expiring soon"],
  ["paused", "Paused"],
  ["review_required", "Needs review"]
];

function formatDate(value) {
  if (!value) return "Not recorded";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Needs review" : date.toLocaleString();
}

function remainingLabel(seconds) {
  if (seconds == null) return "Time unavailable";
  const total = Math.abs(Number(seconds));
  if (!Number.isFinite(total)) return "Time unavailable";
  const days = Math.floor(total / 86400);
  const hours = Math.floor((total % 86400) / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const value = [days ? days + "d" : "", hours + "h", minutes + "m"].filter(Boolean).join(" ");
  return Number(seconds) <= 0 ? "Expired · " + value : value + " remaining";
}

export default function WebsiteSubscriptionsPanel({ initialFilter = "all", viewMode = "subscriptions" } = {}) {
  const [rows, setRows] = useState([]);
  const [filter, setFilter] = useState(initialFilter);
  const [customerId, setCustomerId] = useState(null);
  const [loaded, setLoaded] = useState(false);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [busyProject, setBusyProject] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [serverNow, setServerNow] = useState(Date.now());
  const loadRequest = useRef(0);
  const reminderLock = useRef(false);

  const load = useCallback(async () => {
    const request = ++loadRequest.current;
    setLoading(true);
    setError("");
    try {
      const { data, error: requestError } = await supabase.rpc("admin_list_site_entitlement_monitor", { p_status: "all" });
      if (request !== loadRequest.current) return;
      if (requestError || !Array.isArray(data)) throw new Error("unavailable");
      setRows(data);
      setLoaded(true);
      const serverTime = Date.parse(data[0]?.server_now);
      setServerNow(Number.isFinite(serverTime) ? serverTime : Date.now());
    } catch {
      if (request !== loadRequest.current) return;
      setError("The subscription monitor is temporarily unavailable. Refresh to retry.");
      setRows([]);
      setLoaded(false);
    } finally {
      if (request === loadRequest.current) setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    const timer = window.setInterval(() => setServerNow(value => value + 1000), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const visibleRows = useMemo(() => {
    const query = search.trim().toLowerCase();
    return rows.filter(row => {
      const status = row.billing_status || "review_required";
      const expiry = row.expires_at ? new Date(row.expires_at).getTime() : null;
      const matchesFilter = filter === "all"
        || (filter === "trialing" && status === "trialing")
        || (filter === "paid" && (["active", "grace"].includes(status) || (status === "paused" && Boolean(row.billing_plan_id))))
        || (filter === "paused" && status === "paused")
        || (filter === "review_required" && Boolean(row.needs_review))
        || (filter === "expiring" && ["trialing", "active", "grace", "paused"].includes(status)
          && expiry !== null && expiry >= serverNow && expiry <= serverNow + 6 * 60 * 60 * 1000);
      const matchesSearch = !query || [
        row.site_name, row.site_slug, row.owner_email, row.project_id
      ].some(value => String(value || "").toLowerCase().includes(query));
      return matchesFilter && matchesSearch && (!customerId || row.owner_user_id === customerId);
    });
  }, [rows, search, filter, serverNow, customerId]);

  const customers = useMemo(() => {
    const map = new Map();
    for (const row of rows) {
      if (!row.owner_user_id) continue;
      const customer = map.get(row.owner_user_id) || { id: row.owner_user_id, email: row.owner_email || "Email unavailable", websites: 0 };
      customer.websites += 1;
      map.set(customer.id, customer);
    }
    return [...map.values()].sort((a,b) => a.email.localeCompare(b.email));
  }, [rows]);

  const sendManualReminder = async (row) => {
    if (!row.project_id || !row.owner_user_id || reminderLock.current) return;
    reminderLock.current = true;
    setBusyProject(row.project_id);
    setError("");
    setNotice("");
    try {
      const { data, error: requestError } = await supabase.rpc("admin_send_site_expiry_reminder", {
        p_project_id: row.project_id
      });
      if (requestError || data !== true) throw new Error("unconfirmed");
      setNotice("In-app reminder sent to the website owner.");
      await load();
    } catch {
      setError("The in-app reminder could not be confirmed. Refresh its notification history before retrying. No email was sent.");
    } finally {
      reminderLock.current = false;
      setBusyProject(null);
    }
  };

  const counts = useMemo(() => ({
    total: rows.length,
    trials: rows.filter(row => row.billing_status === "trialing").length,
    paid: rows.filter(row => ["active", "grace"].includes(row.billing_status) || (row.billing_status === "paused" && row.billing_plan_id)).length,
    review: rows.filter(row => row.needs_review).length
  }), [rows]);

  return <section className="bhavishya-reports bhavishya-subscriptions" aria-labelledby="bhavishya-subscriptions-title">
    <button className="bhavishya-back" type="button" onClick={() => window.dispatchEvent(new CustomEvent("bhavishya:subscriptions-back"))}>← Back to overview</button>
    <div className="bhavishya-reports-heading">
      <div><p className="bhavishya-kicker">WEBSITE ACCESS CONTROL</p><h1 id="bhavishya-subscriptions-title">{viewMode === "customers" ? "Customers with websites" : viewMode === "websites" ? "Website inventory" : viewMode === "billing" ? "Paid plans & billing" : "Website subscriptions"}</h1><p>{viewMode === "customers" ? "Browse distinct owners in the authorized website inventory. This is not a list of every registered account." : viewMode === "billing" ? "Review paid website plans and payment dates. This is not a revenue or refund ledger." : "Monitor websites, trials, paid plans, expiry time and reminder history."}</p></div>
      <span className="bhavishya-preview-label">OWNER ONLY</span>
    </div>
    <div className="bhavishya-subscription-metrics">
      <article><small>Websites tracked</small><strong>{loaded ? counts.total : "—"}</strong></article>
      <article><small>Active trials</small><strong>{loaded ? counts.trials : "—"}</strong></article>
      <article><small>Paid websites</small><strong>{loaded ? counts.paid : "—"}</strong></article>
      <article><small>Needs review</small><strong>{loaded ? counts.review : "—"}</strong></article>
    </div>
    {viewMode === "customers" && loaded ? <div className="bhavishya-support-toolbar"><label>Customer<select value={customerId || ""} onChange={e => setCustomerId(e.target.value || null)}><option value="">All customers ({customers.length})</option>{customers.map(c => <option key={c.id} value={c.id}>{c.email} · {c.websites} website(s)</option>)}</select></label></div> : null}
    <div className="bhavishya-support-toolbar bhavishya-subscription-toolbar">
      <label>Filter
        <select value={filter} onChange={event => setFilter(event.target.value)}>
          {FILTERS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </label>
      <label>Search website, owner or ID
        <input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search…" />
      </label>
      <button type="button" className="bhavishya-secondary" disabled={loading} onClick={() => void load()}>{loading ? "Refreshing…" : "Refresh"}</button>
    </div>
    <p className="bhavishya-subscription-note">All countdowns use server timestamps. Reminders are delivered inside the website only; email notifications are disabled.</p>
    {notice ? <p className="bhavishya-success" role="status">{notice}</p> : null}
    {error ? <p className="bhavishya-error" role="alert">{error}</p> : null}
    {error && !loaded ? null : loading && !rows.length ? <p>Loading subscription records…</p> : visibleRows.length ? <div className="bhavishya-subscription-list">
      {visibleRows.map(row => {
        const expiry = row.expires_at ? new Date(row.expires_at).getTime() : null;
        const seconds = expiry == null ? null : Math.floor((expiry - serverNow) / 1000);
        const status = row.billing_status || "review_required";
        return <article className="bhavishya-subscription-card" key={row.project_id}>
          <div className="bhavishya-subscription-card-top">
            <div><strong>{row.site_name || "Unnamed website"}</strong><small>{row.site_slug || row.project_id}</small><small>{row.owner_email || "Owner email unavailable"}</small></div>
            <span className={"bhavishya-demo-status status-" + status}>{status.replaceAll("_", " ")}</span>
          </div>
          <div className="bhavishya-subscription-grid">
            <span><small>Started</small><strong>{formatDate(row.started_at)}</strong></span>
            <span><small>Expires</small><strong>{formatDate(row.expires_at)}</strong></span>
            <span><small>Time left</small><strong>{remainingLabel(seconds)}</strong></span>
            <span><small>Plan / payment</small><strong>{row.billing_plan_id || (status === "trialing" ? "24-hour trial" : row.amount_minor ? "₹" + (Number(row.amount_minor) / 100).toLocaleString("en-IN") : "Not recorded")}</strong></span>
          </div>
          {row.needs_review ? <p className="bhavishya-subscription-warning">This record needs manual reconciliation. Its dates and public status have not been changed.</p> : null}
          <div className="bhavishya-subscription-history">
            <small>Notification history: {Number(row.notification_count || 0)} sent{row.last_notification_at ? " · Last: " + formatDate(row.last_notification_at) + " (" + String(row.last_notification_event || "notice").replaceAll("_", " ") + ")" : " · None recorded"}</small>
          </div>
          <div className="bhavishya-subscription-card-bottom">
            <small>Public status: {row.public_status || "Unknown"} · Last payment: {formatDate(row.last_payment_at)}</small>
            <button type="button" className="bhavishya-secondary" disabled={Boolean(busyProject) || !row.owner_user_id} onClick={() => void sendManualReminder(row)}>{busyProject === row.project_id ? "Sending…" : "Send in-app reminder"}</button>
          </div>
        </article>;
      })}
    </div> : <div className="bhavishya-report-empty"><h2>{loading ? "Loading…" : "No matching websites"}</h2><p>Change the filter or search term, or refresh the verified subscription data.</p></div>}
    <p className="bhavishya-data-note">Automatic 6-hour, 3-hour and expiry notifications require the reviewed database scheduler and notification service. The dashboard does not simulate delivery.</p>
  </section>;
}
