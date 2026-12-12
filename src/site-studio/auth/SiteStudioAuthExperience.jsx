import React, { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, Eye, EyeOff, LockKeyhole, Mail, ShieldCheck, Sparkles } from "lucide-react";
import { supabase } from "../../services/supabase/client.js";
import { AUTH_RETURN_TO_KEY, getSiteStudioAuthReturnTo } from "./auth-routing.js";
import { useAuthTurnstile } from "./use-auth-turnstile.js";
import "./site-studio-auth.css";

function AuthField({ id, label, type = "text", value, onChange, placeholder, autoComplete, minLength, maxLength, required = true, disabled = false, trailing = null, inputMode }) {
  return (
    <label className="studio-auth-field" htmlFor={id}>
      <span>{label}</span>
      <span className={trailing ? "studio-auth-input-wrap has-trailing" : "studio-auth-input-wrap"}>
        <input
          id={id}
          name={id}
          type={type}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          autoComplete={autoComplete}
          minLength={minLength}
          maxLength={maxLength}
          required={required}
          disabled={disabled}
          inputMode={inputMode}
        />
        {trailing}
      </span>
    </label>
  );
}

function PasswordToggle({ visible, onClick, label }) {
  const Icon = visible ? EyeOff : Eye;
  return (
    <button className="studio-auth-password-toggle" type="button" onClick={onClick} aria-label={visible ? "Hide " + label : "Show " + label} aria-pressed={visible}>
      <Icon size={17} aria-hidden="true" />
    </button>
  );
}

export default function SiteStudioAuthExperience({ mode = "signin", notice = "", recoverySession = false, productionOwnerAuth = false, ownerMfaUser = null }) {
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [ownerMfa, setOwnerMfa] = useState(null);
  const [ownerCode, setOwnerCode] = useState("");
  const ownerMfaStartRef = useRef(null);
  const returnTo = useMemo(
    () => getSiteStudioAuthReturnTo(window.location),
    []
  );

  useEffect(() => {
    setError(notice || "");
  }, [notice]);

  useEffect(() => {
    try { window.sessionStorage.setItem(AUTH_RETURN_TO_KEY, returnTo); } catch { /* Redirect restoration is optional. */ }
  }, [returnTo]);

  const authHref = (path) => path + "?next=" + encodeURIComponent(returnTo);

  const beginOwnerMfa = async (user) => {
    if (!productionOwnerAuth || user?.email?.trim().toLowerCase() !== "bhavishyanamdeo23@gmail.com") return false;

    // React Strict Mode can replay mount effects. Keep one in-flight MFA
    // bootstrap per mounted auth experience so two enroll() calls cannot race
    // and collide on Supabase's unique friendly-name constraint.
    if (ownerMfaStartRef.current) return ownerMfaStartRef.current;
    const startPromise = (async () => {
      const { data: factors, error: factorError } = await supabase.auth.mfa.listFactors();
      if (factorError) throw factorError;
      const verified = factors?.totp?.find((factor) => factor.status === "verified");
      if (verified) {
        const { data: challenge, error: challengeError } = await supabase.auth.mfa.challenge({ factorId: verified.id });
        if (challengeError) throw challengeError;
        setOwnerMfa({ factorId: verified.id, challengeId: challenge.id });
        setSuccess("Enter the current code from your authenticator app to continue.");
        return true;
      }

      // Unverified TOTP factors cannot authenticate. Clear interrupted TOTP
      // enrollments for this signed-in owner, regardless of an older display
      // name, but never remove a verified factor.
      const interruptedEnrollments = (factors?.totp || []).filter(
        (factor) => factor.status === "unverified"
      );
      for (const factor of interruptedEnrollments) {
        const { error: unenrollError } = await supabase.auth.mfa.unenroll({ factorId: factor.id });
        if (unenrollError) throw unenrollError;
      }

      let enrollment;
      let { data, error: enrollError } = await supabase.auth.mfa.enroll({
        factorType: "totp",
        friendlyName: "BringMyWeb Production owner"
      });
      if (enrollError && /already exists|duplicate|friendly name/i.test(enrollError.message || "")) {
        // Supabase may still see a name collision after a prior interrupted
        // enrollment was removed. Retry once with a unique label; this does
        // not alter or bypass MFA verification.
        ({ data, error: enrollError } = await supabase.auth.mfa.enroll({
          factorType: "totp",
          friendlyName: `BringMyWeb Production owner recovery ${Date.now()}`
        }));
      }
      if (enrollError) throw enrollError;
      enrollment = data;
      setOwnerMfa({ factorId: enrollment.id, challengeId: null, qrCode: enrollment.totp?.qr_code || "", secret: enrollment.totp?.secret || "" });
      setSuccess("Scan the QR code with an authenticator app, then enter its six-digit code.");
      return true;
    })();
    ownerMfaStartRef.current = startPromise;
    try {
      return await startPromise;
    } finally {
      if (ownerMfaStartRef.current === startPromise) ownerMfaStartRef.current = null;
    }
  };

  const verifyOwnerMfa = async (event) => {
    event.preventDefault();
    if (!ownerMfa || !/^\d{6}$/.test(ownerCode.trim())) { setError("Enter the six-digit authenticator code."); return; }
    setBusy(true);
    setError("");
    try {
      let challengeId = ownerMfa.challengeId;
      if (!challengeId) {
        const { data: challenge, error: challengeError } = await supabase.auth.mfa.challenge({ factorId: ownerMfa.factorId });
        if (challengeError) throw challengeError;
        challengeId = challenge.id;
      }
      const { error: verifyError } = await supabase.auth.mfa.verify({ factorId: ownerMfa.factorId, challengeId, code: ownerCode.trim() });
      if (verifyError) throw verifyError;
      const { data: assurance, error: assuranceError } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      if (assuranceError || assurance?.currentLevel !== "aal2") throw new Error("Authenticator verification did not establish AAL2. Please try again.");
      // SiteStudioApp handles the single atomic bootstrap attempt after the
      // refreshed AAL2 session is observed by the central access resolver.
      window.location.assign(returnTo);
    } catch (reason) {
      setError(reason?.message || "Authenticator verification failed. Please try again.");
    } finally {
      setBusy(false);
    }
  };
  useEffect(() => { if (productionOwnerAuth && ownerMfaUser) { beginOwnerMfa(ownerMfaUser).catch((reason) => setError(reason?.message || "Production owner authenticator setup could not be started.")); } }, [productionOwnerAuth, ownerMfaUser?.id]);

  const isSignup = mode === "signup";
  const isForgot = mode === "forgot";
  const isReset = mode === "reset";
  const captcha = useAuthTurnstile({ mode, active: !ownerMfa && !isReset });
  const emailSubmitLock = useRef(false);

  const googleSubmitLock = useRef(false);
  useEffect(() => {
    const onPageShow = event => {
      // Back navigation from the Google account picker can restore the form
      // from the browser's back/forward cache with its old pending UI.
      if (event.persisted && googleSubmitLock.current) {
        googleSubmitLock.current = false;
        setBusy(false);
      }
    };
    window.addEventListener("pageshow", onPageShow);
    return () => window.removeEventListener("pageshow", onPageShow);
  }, []);
  const signInWithGoogle = async () => {
    if (busy || googleSubmitLock.current || emailSubmitLock.current) return;
    googleSubmitLock.current = true;
    setBusy(true);
    setError("");
    setSuccess("");
    try {
      try { window.sessionStorage.setItem(AUTH_RETURN_TO_KEY, returnTo); } catch { /* Optional return target. */ }
      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          // /studio is the existing callback URL; do not require a Supabase allowlist change.
          redirectTo: window.location.origin + "/studio",
          queryParams: { prompt: "select_account" }
        }
      });
      if (oauthError) throw oauthError;
    } catch (reason) {
      setError(reason?.message || "Google sign-in could not be started. Please try again.");
      googleSubmitLock.current = false;
      setBusy(false);
    }
  };

  const submit = async (event) => {
    event.preventDefault();
    if (busy || emailSubmitLock.current || googleSubmitLock.current) return;
    emailSubmitLock.current = true;
    let captchaUsed = false;
    const captchaOptions = () => {
      const options = captcha.consume();
      captchaUsed = captcha.enabled;
      return options;
    };
    setBusy(true);
    setError("");
    setSuccess("");
    try {
      const normalizedEmail = email.trim();
      if (!isReset && !normalizedEmail) throw new Error("Enter your email address.");

      if (isForgot) {
        const { error: resetError } = await supabase.auth.resetPasswordForEmail(normalizedEmail, {
          // Reuse the already configured Site Studio callback origin and path.
          redirectTo: window.location.origin + "/studio",
          ...captchaOptions()
        });
        if (resetError) throw resetError;
        setSuccess("If an account exists for this email, a password reset link will arrive shortly. Check your inbox.");
        return;
      }

      if (isReset) {
        if (!recoverySession) throw new Error("This password reset link is invalid or has expired. Request a new link to continue.");
        if (password.length < 8) throw new Error("Choose a password with at least 8 characters.");
        if (password !== confirmPassword) throw new Error("Your new password and confirmation do not match.");
        const { error: updateError } = await supabase.auth.updateUser({ password });
        if (updateError) throw updateError;
        setPassword("");
        setConfirmPassword("");
        setSuccess("Your password has been updated. Continue to Site Studio when you're ready.");
        return;
      }

      if (isSignup) {
        if (displayName.trim().length < 2) throw new Error("Enter your name using at least 2 characters.");
        if (password.length < 8) throw new Error("Choose a password with at least 8 characters.");
        if (password !== confirmPassword) throw new Error("Your password and confirmation do not match.");
        const { data, error: signupError } = await supabase.auth.signUp({
          email: normalizedEmail,
          password,
          options: { data: { display_name: displayName.trim() }, emailRedirectTo: window.location.origin + "/studio", ...captchaOptions() }
        });
        if (signupError) throw signupError;
        if (!data.session) {
          setSuccess("Check your email for a confirmation link. If you already have an account, sign in here instead.");
        } else {
          // A successful signup already has an authenticated session. Leave the
          // public signup page and continue to the requested customer workspace.
          window.location.assign(returnTo);
        }
        return;
      }

      const { error: signinError } = await supabase.auth.signInWithPassword({
        email: normalizedEmail,
        password,
        options: captchaOptions()
      });
      if (signinError) throw signinError;
      window.location.assign(returnTo);
    } catch (reason) {
      setError(reason?.message || "We couldn't complete that request. Please try again.");
    } finally {
      if (captchaUsed) captcha.reset();
      emailSubmitLock.current = false;
      setBusy(false);
    }
  };

  const heading = isReset ? "Choose a new password." : isForgot ? "Let's get you back in." : isSignup ? "Create your workspace." : "Welcome back.";
  const description = isReset
    ? "Choose a new password for your BringMyWeb account."
    : isForgot
      ? "Enter the email address connected to your account and we'll send a reset link if it exists."
      : isSignup
        ? "One account for your ideas, websites and Site Studio workspace."
        : "Sign in to continue building something great.";

  return (
    <main className="studio-auth-page">
      <div className="studio-auth-layout">
        <aside className="studio-auth-story">
          <a className="studio-auth-brand" href="/" aria-label="BringMyWeb home">
            <span className="studio-auth-brand-mark"><Sparkles size={22} aria-hidden="true"/></span>
            <span><strong>Bring My Web</strong><small>Studio Builder</small></span>
          </a>
          <div className="studio-auth-story-copy">
            <span className="studio-auth-eyebrow"><i /> YOUR SPACE TO CREATE</span>
            <h2>Build something <em>beautiful.</em></h2>
            <p>Create, customize and publish your website in one simple workspace.</p>
            <div className="studio-auth-trust">
              <span><ShieldCheck size={16} /> Private by design</span>
              <span><Sparkles size={16} /> Made to feel simple</span>
            </div>
          </div>
          <div className="studio-auth-story-foot"><span>DESIGN WITH INTENTION</span><span>BUILT FOR WHAT'S NEXT ↗</span></div>
          
          
        </aside>

        <section className="studio-auth-panel" aria-labelledby="studio-auth-title">
          <div className="studio-auth-mobile-brand">
            <span className="studio-auth-brand-mark"><Sparkles size={22} aria-hidden="true"/></span><strong>Bring My Web</strong>
          </div>
          <div className="studio-auth-panel-top">
            <span className="studio-auth-kicker">SITE STUDIO <span>·</span> SECURE ACCESS</span>
            <a href="/">Back to website</a>
          </div>
          <div className="studio-auth-heading">
            <span className="studio-auth-heading-icon"><LockKeyhole size={18} /></span>
            <h1 id="studio-auth-title">{heading}</h1>
            <p>{description}</p>
          </div>

          {!isForgot && !isReset ? (
            <>
              <nav className="studio-auth-mode-tabs" aria-label="Account access">
                <a aria-current={!isSignup ? "page" : undefined} className={!isSignup ? "active" : ""} href={authHref("/login")}>Sign in</a>
                <a aria-current={isSignup ? "page" : undefined} className={isSignup ? "active" : ""} href={authHref("/signup")}>Create account</a>
              </nav>
              <button className="studio-auth-google" type="button" onClick={signInWithGoogle} disabled={busy} aria-busy={busy && googleSubmitLock.current}>
                <span className="studio-auth-google-mark" aria-hidden="true">G</span>
                <span>{busy && googleSubmitLock.current ? "Connecting securely…" : "Continue with Google"}</span>
                <ArrowRight size={16} aria-hidden="true" />
              </button>
              <div className="studio-auth-separator"><span>OR CONTINUE WITH EMAIL</span></div>
            </>
          ) : null}

          {ownerMfa ? (
            <form className="studio-auth-form" onSubmit={verifyOwnerMfa} aria-busy={busy}>
              <div className="studio-auth-message success" role="status">Production owner access requires authenticator verification (AAL2).</div>
              {ownerMfa.qrCode ? (
                <div className="studio-auth-message">
                  <p>Scan this QR code with your authenticator app.</p>
                  <img src={ownerMfa.qrCode} alt="Authenticator enrollment QR code" style={{ display: "block", maxWidth: "220px", margin: "12px auto" }}/>
                  <p>Manual setup key: <strong>{ownerMfa.secret}</strong></p>
                </div>
              ) : null}
              <AuthField id="owner-authenticator-code" label="AUTHENTICATOR CODE" value={ownerCode} onChange={event => setOwnerCode(event.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="6-digit code" autoComplete="one-time-code" minLength={6} maxLength={6} inputMode="numeric" disabled={busy}/>
              {error ? <div className="studio-auth-message error" role="alert">{error}</div> : null}
              <button className="studio-auth-submit" type="submit" disabled={busy || ownerCode.length !== 6} aria-busy={busy}>{busy ? "Verifying…" : "Verify and continue"} <ArrowRight size={17} aria-hidden="true"/></button>
            </form>
          ) : isReset && !recoverySession ? (
            <div className="studio-auth-message error" role="alert">
              This password reset link is invalid or has expired. Request a new link to continue.
              <a href={authHref("/forgot-password")}>Request another reset link <ArrowRight size={15}/></a>
            </div>
          ) : (
            <form className="studio-auth-form" onSubmit={submit} aria-busy={busy && emailSubmitLock.current}>
              {isSignup ? (
                <AuthField id="display-name" label="YOUR NAME" value={displayName} onChange={event => setDisplayName(event.target.value)} placeholder="How should we address you?" autoComplete="name" minLength={2} maxLength={80} disabled={busy}/>
              ) : null}
              {!isReset ? (
                <AuthField id="email" label="EMAIL ADDRESS" type="email" value={email} onChange={event => setEmail(event.target.value)} placeholder="you@example.com" autoComplete="email" maxLength={254} disabled={busy} trailing={<Mail size={17} aria-hidden="true"/>}/>
              ) : null}
              {!isForgot ? (
                <AuthField id="password" label={isReset ? "NEW PASSWORD" : "PASSWORD"} type={showPassword ? "text" : "password"} value={password} onChange={event => setPassword(event.target.value)} placeholder="At least 8 characters" autoComplete={isReset || isSignup ? "new-password" : "current-password"} minLength={8} disabled={busy} trailing={<PasswordToggle visible={showPassword} onClick={() => setShowPassword(value => !value)} label="password"/>}/>
              ) : null}
              {(isSignup || isReset) ? (
                <AuthField id="confirm-password" label="CONFIRM PASSWORD" type={showConfirmPassword ? "text" : "password"} value={confirmPassword} onChange={event => setConfirmPassword(event.target.value)} placeholder="Enter your password again" autoComplete="new-password" minLength={8} maxLength={128} disabled={busy} trailing={<PasswordToggle visible={showConfirmPassword} onClick={() => setShowConfirmPassword(value => !value)} label="confirmation"/>}/>
              ) : null}
              {isForgot ? <p className="studio-auth-helper">We'll show the same confirmation either way to protect account privacy.</p> : null}
              {error ? <div className="studio-auth-message error" role="alert">{error}</div> : null}
              {success ? <div className="studio-auth-message success" role="status">{success}</div> : null}
              {captcha.enabled ? <div>
                <div ref={captcha.containerRef} aria-label="Security check"/>
                <p className="studio-auth-helper" role="status">{captcha.message}</p>
                {captcha.failed ? <button type="button" className="studio-auth-google" disabled={busy} onClick={captcha.retry}>Retry security check</button> : null}
              </div> : null}
              <button className="studio-auth-submit" type="submit" disabled={busy || (isReset && !recoverySession) || (captcha.enabled && !captcha.ready)} aria-busy={busy && emailSubmitLock.current}>
                {busy && emailSubmitLock.current ? "Please wait…" : isForgot ? "Send reset link" : isReset ? "Update password" : isSignup ? "Create account" : "Sign in"}
                <ArrowRight size={17} aria-hidden="true"/>
              </button>
            </form>
          )}

          {isForgot ? (
            <p className="studio-auth-bottom-link"><a href={authHref("/login")}>Back to sign in</a></p>
          ) : isReset ? (
            success ? <p className="studio-auth-bottom-link"><a href="/studio">Continue to Site Studio</a></p> : null
          ) : !isSignup ? (
            <p className="studio-auth-forgot"><a href={authHref("/forgot-password")}>Forgot password?</a></p>
          ) : null}

          {!isForgot && !isReset ? (
            <p className="studio-auth-bottom-link">
              {isSignup ? <>Already have an account? <a href={authHref("/login")}>Sign in</a></> : <>New to BringMyWeb? <a href={authHref("/signup")}>Create an account</a></>}
            </p>
          ) : null}
          <div className="studio-auth-legal"><ShieldCheck size={14}/> Your sign-in is protected by BringMyWeb's secure authentication service.</div>
        </section>
      </div>
    </main>
  );
}
