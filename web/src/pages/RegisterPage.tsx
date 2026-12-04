import { FormEvent, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import { api } from "../api";
import { idProblem } from "../idcheck";
import { Icon, LogoMark } from "../icons";
import { useForcedLight } from "../theme";
import { errText } from "../ui";

const today = () => new Date().toLocaleDateString("en-CA");

/** Patients create their own account here. Staff accounts are made by an administrator, never here. */
export default function RegisterPage() {
  useForcedLight();
  const navigate = useNavigate();
  const [f, setF] = useState({ first_name: "", last_name: "", id_number: "", date_of_birth: "", email: "", phone: "", password: "" });
  const [consent, setConsent] = useState(false);
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });

  const problems: Record<string, string | null> = {
    first_name: f.first_name.trim() ? null : "Enter your first name.",
    last_name: f.last_name.trim() ? null : "Enter your last name.",
    date_of_birth: !f.date_of_birth ? "Choose your date of birth." : f.date_of_birth >= today() ? "Date of birth must be in the past." : null,
    id_number: idProblem(f.id_number, f.date_of_birth),
    email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim()) ? null : "Enter a valid email address.",
    phone: /^\+?\d{9,15}$/.test(f.phone.replace(/[\s-]/g, "")) ? null : "Enter a cell number, like 0821234567.",
    password: f.password.length >= 8 ? null : "At least 8 characters.",
    consent: consent ? null : "Please accept the privacy notice.",
  };
  const bad = Object.values(problems).some(Boolean);
  const show = (k: string) => (touched ? problems[k] : null);
  const input = (k: keyof typeof f, label: string, extra: Record<string, unknown> = {}) => (
    <label>{label}
      <input value={f[k]} onChange={set(k)} aria-invalid={!!show(k)} {...extra} />
      {show(k) && <small className="field-msg" role="alert"><Icon name="alert" size={14} /> {show(k)}</small>}
    </label>
  );

  async function submit(e: FormEvent) {
    e.preventDefault();
    setTouched(true);
    if (bad) return;
    setBusy(true);
    setError(null);
    try {
      await api.post("/auth/register", { ...f, first_name: f.first_name.trim(), last_name: f.last_name.trim(), email: f.email.trim(), id_number: f.id_number.trim(), consent });
      navigate("/login", { state: { notice: "Account created. Sign in to book your first visit.", email: f.email.trim() } });
    } catch (err) {
      setError(errText(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="login-page">
      <div className="login-card register-card">
        <section className="login-visual">
          <Link className="brand brand-link" to="/" aria-label="ClinicConnect homepage"><LogoMark size={32} /> <span>Clinic<b>Connect</b></span></Link>
          <div className="visual-copy">
            <h1>Less waiting.<br />Better care.</h1>
            <p>Book a visit, check in and follow your place in the queue, all from your phone or laptop.</p>
          </div>
        </section>
        <section className="login-form-wrap">
          <form className="login-form reg-form" noValidate onSubmit={submit}>
            <div>
              <h2>Create your account</h2>
              <p className="muted">It takes a minute. This is a demo clinic, so please use made-up details.</p>
            </div>
            {error && <div className="error" role="alert"><Icon name="alert" size={18} /><span>{error}</span></div>}
            <div className="two">
              {input("first_name", "First name", { autoComplete: "given-name" })}
              {input("last_name", "Last name", { autoComplete: "family-name" })}
            </div>
            {input("id_number", "ID or passport number", { inputMode: "text", autoComplete: "off" })}
            {input("date_of_birth", "Date of birth", { type: "date", max: today() })}
            {input("email", "Email", { type: "email", autoComplete: "email" })}
            {input("phone", "Cell number", { type: "tel", placeholder: "0821234567", autoComplete: "tel" })}
            <label>Password (8+ characters)
              <span className="field">
                <input type={showPw ? "text" : "password"} value={f.password} onChange={set("password")} aria-invalid={!!show("password")} autoComplete="new-password" style={{ paddingLeft: 14 }} />
                <button type="button" className="icon-btn pw-toggle" onClick={() => setShowPw((v) => !v)} aria-label={showPw ? "Hide password" : "Show password"}><Icon name={showPw ? "eyeoff" : "eye"} size={18} /></button>
              </span>
              {show("password") && <small className="field-msg" role="alert"><Icon name="alert" size={14} /> {show("password")}</small>}
            </label>
            <label className="consent">
              <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
              <span>I accept the privacy notice and agree to my details being used to run my appointments.</span>
            </label>
            {show("consent") && <small className="field-msg" role="alert"><Icon name="alert" size={14} /> {problems.consent}</small>}
            <button className="primary big" disabled={busy}>{busy ? "Please wait…" : "Create account"}</button>
            <p className="login-foot">Already have an account? <Link to="/login">Sign in</Link></p>
          </form>
        </section>
      </div>
    </div>
  );
}
