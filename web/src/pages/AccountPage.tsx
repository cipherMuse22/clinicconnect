import { FormEvent, useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";

import type { NavItem } from "../App";
import { api } from "../api";
import { useAuth } from "../auth";
import { Icon, IconName, LogoMark } from "../icons";
import { Avatar, Card, ErrorBox, errText } from "../ui";

const ROLE_LABEL: Record<string, string> = {
  receptionist: "Receptionist",
  nurse: "Nurse",
  doctor: "Doctor",
  clinic_manager: "Clinic manager",
  inventory_manager: "Inventory manager",
  system_admin: "System admin",
};
const ROLE_BLURB: Record<string, string> = {
  receptionist: "Checks patients in, manages the queue and the schedule.",
  nurse: "Calls patients, runs visits and records stock used.",
  doctor: "Sees patients, runs consultations and completes visits.",
  clinic_manager: "Oversees branches, reports and day-to-day operations.",
  inventory_manager: "Keeps medicine and supplies stocked.",
  system_admin: "Full access: staff, services, branches and the audit log.",
};

type Tab = "overview" | "details" | "access" | "security" | "preferences";
const TABS: { id: Tab; label: string; icon: IconName }[] = [
  { id: "overview", label: "Overview", icon: "chart" },
  { id: "details", label: "Personal details", icon: "user" },
  { id: "access", label: "Branches & access", icon: "branch" },
  { id: "security", label: "Security", icon: "lock" },
  { id: "preferences", label: "Preferences", icon: "sun" },
];

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="acc-row">
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

const read = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const write = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* not remembered */ } };

/** Full-page account area with its own collapsible sidebar (icon rail <-> full menu). */
export default function AccountPage({ items }: { items: NavItem[] }) {
  const { me, branches, logout } = useAuth();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [collapsed, setCollapsed] = useState(() => read("cc_acc_collapsed") === "1");
  const [drawer, setDrawer] = useState(false);
  const tab = (TABS.find((t) => t.id === params.get("tab"))?.id ?? "overview") as Tab;
  const name = `${me?.first_name ?? ""} ${me?.last_name ?? ""}`.trim();
  const roles = me?.role_names ?? [];
  const roleText = roles.map((r) => ROLE_LABEL[r] ?? r).join(", ");
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const home = items[0]?.path ?? "";

  useEffect(() => {
    document.title = "My account · ClinicConnect";
    if (!drawer) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setDrawer(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [drawer]);

  const toggle = () => setCollapsed((c) => { write("cc_acc_collapsed", c ? "0" : "1"); return !c; });
  const go = (t: Tab) => { setParams({ tab: t }, { replace: true }); setDrawer(false); };
  const leave = (to: string) => { logout(); navigate(to); };
  const current = TABS.find((t) => t.id === tab)!;

  return (
    <div className={`acs ${collapsed ? "collapsed" : ""} ${drawer ? "drawer-open" : ""}`}>
      <div className="acs-scrim" onClick={() => setDrawer(false)} />
      <aside className="acs-side" aria-label="Account navigation">
        <div className="acs-top">
          <a className="acs-brand" href="/" title="ClinicConnect homepage"><LogoMark size={30} /><span className="lbl">Clinic<b>Connect</b></span></a>
          <button className="acs-collapse" onClick={toggle} aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"} aria-expanded={!collapsed} title={collapsed ? "Expand" : "Collapse"}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m15 6-6 6 6 6" /></svg>
          </button>
        </div>

        <div className="acs-who">
          <Avatar name={name} />
          <div className="lbl"><strong>{name}</strong><span>{roleText}</span></div>
        </div>

        <nav className="acs-nav">
          <p className="acs-cap lbl">Account</p>
          {TABS.map((t) => (
            <button key={t.id} className={t.id === tab ? "active" : ""} aria-current={t.id === tab ? "page" : undefined} onClick={() => go(t.id)} title={collapsed ? t.label : undefined}>
              <Icon name={t.icon} /> <span className="lbl">{t.label}</span>
            </button>
          ))}
          <p className="acs-cap lbl">Go to</p>
          <Link to={`/${home}`} title={collapsed ? "Back to dashboard" : undefined}><Icon name="queue" /> <span className="lbl">Back to dashboard</span></Link>
          <a href="/" target="_blank" rel="noreferrer" title={collapsed ? "Public homepage" : undefined}><Icon name="monitor" /> <span className="lbl">Public homepage</span></a>
        </nav>

        <div className="acs-foot">
          <button onClick={() => leave("/login")} title={collapsed ? "Switch account" : undefined}><Icon name="user" /> <span className="lbl">Switch account</span></button>
          <button className="danger" onClick={() => leave("/")} title={collapsed ? "Sign out" : undefined}><Icon name="logout" /> <span className="lbl">Sign out</span></button>
        </div>
      </aside>

      <div className="acs-main">
        <header className="acs-bar">
          <button className="acs-burger" onClick={() => setDrawer(true)} aria-label="Open account menu"><Icon name="menu" size={22} /></button>
          <nav className="crumbs" aria-label="Breadcrumb"><Link to={`/${home}`}>Dashboard</Link><span>/</span><span>Account</span><span>/</span><b>{current.label}</b></nav>
          <Link className="acs-back" to={`/${home}`}>← Back to dashboard</Link>
        </header>

        <div className="acs-body" key={tab}>
          {tab === "overview" && (
            <>
              <section className="acc-hero">
                <Avatar name={name} />
                <div className="acc-hero-text">
                  <p className="eyebrow-light">{greeting}</p>
                  <h1>{me?.first_name}<span>.</span></h1>
                  <p className="acc-sub">{me?.email}</p>
                </div>
                <ul className="acc-stats">
                  <li><b>{branches.length}</b><span>{branches.length === 1 ? "branch" : "branches"}</span></li>
                  <li><b>{items.length}</b><span>pages you can open</span></li>
                  <li><b>{roles.length}</b><span>{roles.length === 1 ? "role" : "roles"}</span></li>
                </ul>
              </section>
              <div className="acs-tiles">
                {TABS.filter((t) => t.id !== "overview").map((t) => (
                  <button key={t.id} className="acs-tile" onClick={() => go(t.id)}>
                    <span className="b-ic"><Icon name={t.icon} size={18} /></span>
                    <strong>{t.label}</strong>
                    <small>{{ details: "Name, email, staff ID", access: "Your branches and what your roles allow", security: "Change your password", preferences: "Appearance" }[t.id as string]}</small>
                  </button>
                ))}
              </div>
            </>
          )}

          {tab === "details" && (
            <Card title="Personal details">
              <dl className="acc-list">
                <Row label="First name">{me?.first_name}</Row>
                <Row label="Last name">{me?.last_name}</Row>
                <Row label="Email">{me?.email}</Row>
                <Row label="Staff ID"><code>#{me?.staff_id}</code></Row>
                <Row label="Roles">{roles.map((r) => <span key={r} className="role-chip">{ROLE_LABEL[r] ?? r}</span>)}</Row>
                <Row label="Account status"><span className="role-chip ok">Active</span></Row>
              </dl>
              <p className="muted small">To change your name, email or roles, ask a system admin. This keeps the audit log trustworthy.</p>
            </Card>
          )}

          {tab === "access" && (
            <>
              <Card title="Your branches">
                {branches.length === 0 ? <p className="muted">No branch assigned yet.</p> : (
                  <div className="acc-branches">
                    {branches.map((b) => (
                      <div key={b.branch_id} className="acc-branch">
                        <span className="b-ic"><Icon name="branch" size={18} /></span>
                        <div><strong>{b.branch_name}</strong><span>{b.address ?? "No address on file"}</span>{b.phone && <small>{b.phone}</small>}</div>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
              <Card title="What your roles allow">
                <ul className="acc-roles">
                  {roles.map((r) => <li key={r}><strong>{ROLE_LABEL[r] ?? r}</strong><span>{ROLE_BLURB[r]}</span></li>)}
                </ul>
                <div className="acc-pages">
                  {items.map((n) => <span key={n.path} className="role-chip"><Icon name={n.icon} size={14} /> {n.label}</span>)}
                </div>
              </Card>
            </>
          )}

          {tab === "security" && <PasswordCard onDone={() => leave("/login")} />}

          {tab === "preferences" && (
            <Card title="Appearance">
              <p className="muted">Choose how the dashboard looks on this device.</p>
              <div className="seg" role="radiogroup" aria-label="Theme">
                <button role="radio" aria-checked="true" className="on"><Icon name="sun" /> Light</button>
                <button role="radio" aria-checked="false" disabled title="Coming soon"><Icon name="moon" /> Dark <small>soon</small></button>
              </div>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}

function PasswordCard({ onDone }: { onDone: () => void }) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const score = [next.length >= 8, /[A-Z]/.test(next) && /[a-z]/.test(next), /\d/.test(next), /[^A-Za-z0-9]/.test(next) || next.length >= 14].filter(Boolean).length;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (next !== again) return setError("The two new passwords don't match.");
    setBusy(true);
    try {
      await api.post("/auth/staff/change-password", { current_password: current, new_password: next });
      setDone(true);
      setTimeout(onDone, 2200);
    } catch (err) {
      setError(errText(err));
    } finally {
      setBusy(false);
    }
  }

  if (done) return <Card title="Password changed"><p className="acc-done"><Icon name="check" size={20} /> Done. For your safety every device is signed out, so you'll sign in again with the new password…</p></Card>;

  return (
    <Card title="Change password">
      <form className="acc-form" onSubmit={submit} autoComplete="off">
        {error && <ErrorBox message={error} />}
        <label>Current password<input type={show ? "text" : "password"} value={current} onChange={(e) => setCurrent(e.target.value)} required autoComplete="current-password" /></label>
        <label>New password<input type={show ? "text" : "password"} value={next} onChange={(e) => setNext(e.target.value)} required minLength={8} autoComplete="new-password" /></label>
        <div className={`meter s${score}`} aria-hidden="true"><i /><i /><i /><i /></div>
        <small className="muted">At least 8 characters. Mix upper and lower case, numbers and symbols for a stronger one.</small>
        <label>Repeat new password<input type={show ? "text" : "password"} value={again} onChange={(e) => setAgain(e.target.value)} required autoComplete="new-password" /></label>
        <label className="check"><input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} /> Show passwords</label>
        <div><button className="primary" disabled={busy}>{busy ? "Saving…" : "Update password"}</button></div>
        <small className="muted">Changing it signs you out of every device.</small>
      </form>
    </Card>
  );
}
