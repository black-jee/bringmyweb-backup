import { useEffect, useRef, useState } from "react";
import { createAuthCaptchaSlot } from "./auth-captcha-token.js";

const SCRIPT = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
let scriptPromise;
function loadTurnstile() {
  if (window.turnstile?.render) return Promise.resolve(window.turnstile);
  if (scriptPromise) return scriptPromise;
  scriptPromise = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = SCRIPT;
    script.async = true;
    const timeout = window.setTimeout(() => finish(false), 15000);
    function finish(ok) {
      window.clearTimeout(timeout);
      script.onload = null;
      script.onerror = null;
      if (ok && window.turnstile?.render) resolve(window.turnstile);
      else { script.remove(); reject(new Error("Security check could not load")); }
    }
    script.onload = () => finish(true);
    script.onerror = () => finish(false);
    document.head.appendChild(script);
  }).catch(error => { scriptPromise = undefined; throw error; });
  return scriptPromise;
}

export function useAuthTurnstile({ mode, active }) {
  // Public site key only. The secret belongs exclusively in Supabase Auth.
  const key = (import.meta.env.VITE_AUTH_TURNSTILE_SITE_KEY || "").trim();
  const enabled = active && Boolean(key) && ["signin", "signup", "forgot"].includes(mode);
  const scope = key + ":" + mode;
  const containerRef = useRef(null);
  const widgetRef = useRef(null);
  const slotRef = useRef(null);
  if (!slotRef.current) slotRef.current = createAuthCaptchaSlot();
  const [state, setState] = useState({ scope: "", ready: false, failed: false, message: "" });
  const [attempt, setAttempt] = useState(0);
  const slot = slotRef.current;
  useEffect(() => {
    slot.clear();
    if (!enabled) return;
    let live = true;
    const update = (ready, failed, message) => {
      if (live) setState({ scope, ready, failed, message });
    };
    const invalidate = (message) => {
      if (!live) return;
      slot.clear();
      update(false, true, message);
    };
    update(false, false, "Completing a security check…");
    loadTurnstile().then(api => {
      if (!live || !containerRef.current) return;
      const id = api.render(containerRef.current, {
        sitekey: key, theme: "light", size: "flexible", "response-field": false,
        callback(token) {
          if (!live) return;
          if (slot.store(scope, token)) update(true, false, "Security check complete.");
          else invalidate("Security check failed. Please retry.");
        },
        "expired-callback": () => invalidate("Security check expired. Please retry."),
        "timeout-callback": () => invalidate("Security check timed out. Please retry."),
        "error-callback": () => invalidate("Security check unavailable. Please retry."),
        "unsupported-callback": () => invalidate("Security check is not supported in this browser.")
      });
      widgetRef.current = { api, id };
    }).catch(() => invalidate("Security check could not load. Please retry."));
    return () => {
      live = false;
      slot.clear();
      const widget = widgetRef.current;
      widgetRef.current = null;
      if (widget) { try { widget.api.remove(widget.id); } catch { /* no reusable token */ } }
    };
  }, [enabled, key, scope, attempt, slot]);

  function retry() {
    slot.clear();
    setState({ scope, ready: false, failed: false, message: "Completing a security check…" });
    setAttempt(value => value + 1);
  }
  function consume() {
    if (!enabled) return {};
    const token = slot.take(scope);
    if (!token) { retry(); throw new Error("Complete the security check and try again."); }
    setState({ scope, ready: false, failed: false, message: "Verifying securely…" });
    return { captchaToken: token };
  }
  return {
    enabled, containerRef, consume, reset: retry, retry,
    ready: enabled && state.scope === scope && state.ready,
    failed: enabled && state.scope === scope && state.failed,
    message: state.scope === scope ? state.message : "Completing a security check…"
  };
}
