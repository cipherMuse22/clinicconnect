import { FormEvent, useState } from "react";
import { Link, useLocation } from "react-router-dom";

import { useForcedLight } from "../theme";

import { api } from "../api";
import { useAuth } from "../auth";
import { Icon, IconName, LogoMark, ShieldMark } from "../icons";
import { errText } from "../ui";

type Mode = "login" | "forgot" | "reset";

export default function LoginPage() {
  useForcedLight();
  const { signIn, notice } = useAuth();
  const placed = (useLocation().state as { notice?: string; email?: string } | null) ?? {};
  const [mode, setMode] = useState<Mode>("login");
  const [email, setEmail] = useState(placed.email ?? "");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [info, setInfo] = useState<string | null>(placed.notice ?? null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(false);
  const [touched, setTouched] = useState<{ email?: boolean; password?: boolean; code?: boolean }>({});
  const touch = (k: "email" | "password" | "code") => setTouched((t) => ({ ...t, [k]: true }));

  // Inline validation: a red border AND a written message, plus a green tick once a field is valid.
  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  const emailErr = touched.email && !emailOk ? (email.trim() ? "Enter a valid email address, like name@clinic.co.za." : "Enter your email address.") : null;
  const pwOk = mode === "reset" ? password.length >= 8 : password.length > 0;
  const pwErr = touched.password && !pwOk ? (mode === "reset" ? "Password must be at least 8 characters." : "Enter your password.") : null;
  const codeOk = code.trim().length > 0;
  const codeErr = touched.code && !codeOk ? "Enter the code from the email." : null;
  const formOk = emailOk && (mode === "forgot" || pwOk) && (mode !== "reset" || codeOk);
  const guard = (e: FormEvent, go: (e: FormEvent) => void) => {
    e.preventDefault();
    setTouched({ email: true, password: true, code: true });
    if (formOk) go(e);
  };

  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (err) {
      setError(errText(err));
    } finally {
      setBusy(false);
    }
  }

  const submitLogin = (e: FormEvent) => {
    e.preventDefault();
    void run(async () => {
      await signIn(email, password); // staff land on the dashboard, patients on their own pages
    });
  };

  const submitForgot = (e: FormEvent) => {
    e.preventDefault();
    void run(async () => {
      // The same form serves staff and patients, so ask for both. The answer never reveals which one exists.
      await Promise.all(["staff", "patient"].map((t) => api.post("/auth/password-reset/request", { email: email.trim(), account_type: t }).catch(() => null)));
      setInfo("If that email has an account, a reset code has been sent. Enter it below.");
      setPassword("");
      setMode("reset");
    });
  };

  const submitReset = (e: FormEvent) => {
    e.preventDefault();
    void run(async () => {
      const body = { email: email.trim(), code: code.trim(), new_password: password };
      try {
        await api.post("/auth/password-reset/confirm", { ...body, account_type: "staff" });
      } catch {
        await api.post("/auth/password-reset/confirm", { ...body, account_type: "patient" });
      }
      setInfo("Password changed. Sign in with your new password.");
      setPassword("");
      setCode("");
      setMode("login");
    });
  };

  const back = () => {
    setMode("login");
    setError(null);
    setInfo(null);
  };

  const title = mode === "login" ? "Welcome" : mode === "forgot" ? "Reset your password" : "Enter your reset code";
  const sub = mode === "login" ? "Sign in to your ClinicConnect account." : mode === "forgot" ? "We will email you a one-time code." : "Check your email for the code, then choose a new password.";
  const field = (icon: IconName, input: JSX.Element, trailing?: JSX.Element, err?: string | null, ok?: boolean) => (
    <>
      <span className={`field ${err ? "invalid" : ""} ${ok && !err ? "valid" : ""}`}>
        <Icon name={icon} size={18} />{input}{trailing}
        {ok && !err && !trailing && <Icon name="check" size={18} className="tick" />}
      </span>
      {err && <small className="field-msg" role="alert"><Icon name="alert" size={14} /> {err}</small>}
    </>
  );

  return (
    <div className="login-page">
      <div className="login-card">
        <section className="login-visual">
          <a className="brand brand-link" href="/" title="Back to the ClinicConnect homepage" aria-label="ClinicConnect homepage"><LogoMark size={32} /> <span>Clinic<b>Connect</b></span></a>
          <div className="visual-copy">
            <h1>Less waiting.<br />Better care.</h1>
            <p>Appointments, check-in, queues and stock for every branch, in one place.</p>
          </div>
          
        </section>
        <section className="login-form-wrap">
          <form className="login-form" autoComplete="off" noValidate onSubmit={(e) => guard(e, mode === "login" ? submitLogin : mode === "forgot" ? submitForgot : submitReset)}>
            <ShieldMark />
            <div>
              <h2>{title}</h2>
              <p className="muted">{sub}</p>
            </div>
            {(notice || error) && <div className="error" role="alert"><Icon name="alert" size={18} /><span>{error ?? notice}</span></div>}
            {info && !error && <div className="notice" role="status">{info}</div>}
            <label>Email
              {field("mail", <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} onBlur={() => touch("email")} aria-invalid={!!emailErr} autoFocus autoComplete="off" spellCheck={false} placeholder="you@clinic.co.za" />, undefined, emailErr, emailOk && email !== "")}
            </label>
            {mode === "reset" && (
              <label>Code from the email
                {field("shield", <input value={code} onChange={(e) => setCode(e.target.value)} onBlur={() => touch("code")} aria-invalid={!!codeErr} autoComplete="one-time-code" />, undefined, codeErr, codeOk)}
              </label>
            )}
            {mode !== "forgot" && (
              <label>{mode === "reset" ? "New password (8+ characters)" : "Password"}
                {field(
                  "lock",
                  <input type={show ? "text" : "password"} value={password} onChange={(e) => setPassword(e.target.value)} onBlur={() => touch("password")} aria-invalid={!!pwErr} autoComplete="new-password" />,
                  <button type="button" className="icon-btn pw-toggle" onClick={() => setShow((v) => !v)} aria-label={show ? "Hide password" : "Show password"}><Icon name={show ? "eyeoff" : "eye"} size={18} /></button>,
                  pwErr,
                  false,
                )}
              </label>
            )}
            <button className="primary big" disabled={busy}>
              {busy ? "Please wait…" : mode === "login" ? "Sign in" : mode === "forgot" ? "Send reset code" : "Change password"}
            </button>
            {mode === "login" ? (
              <>
                <button type="button" className="link" onClick={() => { setMode("forgot"); setError(null); setInfo(null); }}>Forgot your password?</button>
                <div className="or-line"><span>New to ClinicConnect?</span></div>
                <Link className="btn big wide" to="/register">Create a patient account</Link>
              </>
            ) : (
              <button type="button" className="link" onClick={back}>Back to sign in</button>
            )}
          </form>
          <p className="login-foot">Staff accounts are created by your clinic administrator.</p>
        </section>
      </div>
    </div>
  );
}
