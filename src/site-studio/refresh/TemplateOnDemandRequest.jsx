import React, { useState } from "react";
import { supabase } from "../../services/supabase/client.js";
import "./template-on-demand.css";

const DAY_OPTIONS = [
  ["monday", "Mon"], ["tuesday", "Tue"], ["wednesday", "Wed"],
  ["thursday", "Thu"], ["friday", "Fri"], ["saturday", "Sat"], ["sunday", "Sun"]
];
const TIME_OPTIONS = [
  ["morning", "Morning", "9 AM – 12 PM"],
  ["afternoon", "Afternoon", "12 PM – 4 PM"],
  ["evening", "Evening", "4 PM – 8 PM"]
];
const PROJECT_OPTIONS = [
  ["business-website", "Business website"], ["portfolio", "Portfolio"],
  ["online-store", "Online store"], ["restaurant", "Restaurant / café"],
  ["event-platform", "Event or community"], ["landing-page", "Landing page"],
  ["dashboard", "Dashboard / web app"], ["other", "Something else"]
];

export function TemplateOnDemandRequest({ onClose }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [contactPreference, setContactPreference] = useState("whatsapp");
  const [projectType, setProjectType] = useState("business-website");
  const [requirements, setRequirements] = useState("");
  const [days, setDays] = useState([]);
  const [times, setTimes] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [reference, setReference] = useState("");
  const [contactConsent, setContactConsent] = useState(false);
  const [honeypot, setHoneypot] = useState("");

  const toggleChoice = (current, value, allValue) => {
    if (value === allValue) return current.includes(allValue) ? [] : [allValue];
    const withoutAll = current.filter((item) => item !== allValue);
    return withoutAll.includes(value) ? withoutAll.filter((item) => item !== value) : [...withoutAll, value];
  };

  const submit = async (event) => {
    event.preventDefault();
    if (busy) return;
    if (!days.length || !times.length) {
      setError("Choose your available days and time windows, or select the flexible option.");
      return;
    }
    if (requirements.trim().length < 15) {
      setError("Please tell us a little more about the website you need (at least 15 characters).");
      return;
    }
    if ((contactPreference === "phone" || contactPreference === "whatsapp") && phone.trim().length < 7) {
      setError("Add a valid phone number for your selected contact method.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Kolkata";
      const preferredTime = times.includes("all-time") ? "All time / Flexible" : times.join(", ");
      const { data, error: requestError } = await supabase.functions.invoke("request-consultation", {
        body: {
          name: name.trim(),
          email: email.trim().toLowerCase(),
          phone: phone.trim(),
          contact_preference: contactPreference,
          project_type: projectType,
          request_kind: "template-on-demand",
          requirements: requirements.trim(),
          preferred_days: days,
          preferred_time_windows: times,
          preferred_time: preferredTime,
          timezone,
          contact_consent: contactConsent,
          website: honeypot
        }
      });
      if (requestError?.context?.status === 409) throw new Error("You already requested your introductory call. We’ll contact you using the details you provided.");
      if (requestError || data?.ok !== true) throw requestError || new Error(data?.error || "Your request could not be submitted.");
      setReference(data.reference || "received");
    } catch (submitError) {
      setError(submitError?.message || "We couldn't submit your request. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return <div className="tod-overlay" role="presentation">
    <section className="tod-dialog" role="dialog" aria-modal="true" aria-labelledby="tod-title">
      <button className="tod-close" type="button" onClick={onClose} aria-label="Close request form">×</button>
      {reference ? <div className="tod-success" role="status">
        <span className="tod-success-mark">✓</span>
        <p className="tod-eyebrow">REQUEST RECEIVED</p>
        <h2 id="tod-title">We’ll take it from here.</h2>
        <p>We received your request. Your 15-minute call is <strong>not confirmed yet</strong>; we’ll contact you to agree on a time.</p>
        <div className="tod-reference">Request reference <strong>{reference}</strong></div>
        <button className="tod-submit" type="button" onClick={onClose}>Done</button>
      </div> : <>
        <p className="tod-eyebrow">TEMPLATE ON DEMAND · FREE CONSULTATION</p>
        <h2 id="tod-title">Let’s create the right template for you.</h2>
        <p className="tod-intro">Tell us what you have in mind. Request a free 15-minute consultation; we’ll confirm the call with you manually.</p>
        <form className="tod-form" onSubmit={submit}>
          <div className="tod-honeypot" aria-hidden="true"><label>Leave this field empty<input value={honeypot} onChange={(event) => setHoneypot(event.target.value)} tabIndex={-1} autoComplete="off"/></label></div>
          <div className="tod-two-col">
            <label>Your name<input value={name} onChange={(event) => setName(event.target.value)} maxLength={100} autoComplete="name" required placeholder="e.g. Aarav Sharma"/></label>
            <label>Email address<input type="email" value={email} onChange={(event) => setEmail(event.target.value)} maxLength={254} autoComplete="email" required placeholder="you@example.com"/></label>
          </div>
          <label>Phone / WhatsApp number <span className="tod-optional">Required if you choose phone or WhatsApp</span><input type="tel" value={phone} onChange={(event) => setPhone(event.target.value)} maxLength={40} autoComplete="tel" placeholder="+91 98765 43210"/></label>
          <fieldset><legend>How should we contact you?</legend><div className="tod-choice-row">
            {[["whatsapp","WhatsApp"],["phone","Phone call"],["email","Email"]].map(([value,label]) => <label className="tod-choice" key={value}><input type="radio" name="contactPreference" value={value} checked={contactPreference === value} onChange={() => setContactPreference(value)}/><span>{label}</span></label>)}
          </div></fieldset>
          <fieldset><legend>What are you looking to build?</legend><div className="tod-project-grid">
            {PROJECT_OPTIONS.map(([value,label]) => <label className="tod-choice" key={value}><input type="radio" name="projectType" value={value} checked={projectType === value} onChange={() => setProjectType(value)}/><span>{label}</span></label>)}
          </div></fieldset>
          <fieldset><legend>Which days usually work for you?</legend><p className="tod-hint">Choose more than one, or pick Any day.</p><div className="tod-choice-row tod-day-row">
            {DAY_OPTIONS.map(([value,label]) => <label className="tod-choice tod-day" key={value}><input type="checkbox" checked={days.includes(value)} onChange={() => setDays((current) => toggleChoice(current,value,"any-day"))}/><span>{label}</span></label>)}
            <label className="tod-choice tod-flexible"><input type="checkbox" checked={days.includes("any-day")} onChange={() => setDays((current) => toggleChoice(current,"any-day","any-day"))}/><span>Any day</span></label>
          </div></fieldset>
          <fieldset><legend>What time is convenient?</legend><p className="tod-hint">Select every time window that works, or choose All time / Flexible.</p><div className="tod-time-grid">
            {TIME_OPTIONS.map(([value,label,detail]) => <label className="tod-choice tod-time" key={value}><input type="checkbox" checked={times.includes(value)} onChange={() => setTimes((current) => toggleChoice(current,value,"all-time"))}/><span><strong>{label}</strong><small>{detail}</small></span></label>)}
            <label className="tod-choice tod-time tod-flexible"><input type="checkbox" checked={times.includes("all-time")} onChange={() => setTimes((current) => toggleChoice(current,"all-time","all-time"))}/><span><strong>All time / Flexible</strong><small>Any time window works</small></span></label>
          </div><p className="tod-timezone">Times are interpreted in your device’s time zone: {Intl.DateTimeFormat().resolvedOptions().timeZone || "local time"}.</p></fieldset>
          <label>Tell us what you need<textarea value={requirements} onChange={(event) => setRequirements(event.target.value)} minLength={15} maxLength={3000} rows={4} required placeholder="What is your business or idea? What pages, features, style, or examples do you have in mind?"/></label>
          <label><input type="checkbox" required checked={contactConsent} onChange={(event) => setContactConsent(event.target.checked)}/> You may contact me about this consultation.</label>
          {error ? <p className="tod-error" role="alert">{error}</p> : null}
          <div className="tod-form-footer"><span>Free · 15 minutes · No payment required</span><button className="tod-submit" type="submit" disabled={busy}>{busy ? "Sending request…" : "Request my free consultation"}</button></div>
        </form>
      </>}
    </section>
  </div>;
}
