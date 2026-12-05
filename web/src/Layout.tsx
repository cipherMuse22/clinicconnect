import { useEffect, useRef, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";

import type { NavItem } from "./App";
import { useAuth } from "./auth";
import { Icon, LogoMark } from "./icons";
import { Avatar, Empty, Modal } from "./ui";

const ROLE_LABEL: Record<string, string> = {
  receptionist: "Receptionist",
  nurse: "Nurse",
  doctor: "Doctor",
  clinic_manager: "Clinic manager",
  inventory_manager: "Inventory manager",
  system_admin: "System admin",
};

/** "Dr Mercy", "Nurse Mpho": staff are greeted by their job, patients (who have their own pages) by first name. */
const TITLE: [string, string][] = [
  ["doctor", "Dr"], ["nurse", "Nurse"], ["clinic_manager", "Manager"], ["system_admin", "Admin"], ["receptionist", "Receptionist"], ["inventory_manager", "Stock controller"],
];
export function greetingName(roles: string[] | undefined, first: string | undefined): string {
  const t = TITLE.find(([r]) => roles?.includes(r))?.[1];
  return [t, first].filter(Boolean).join(" ");
}

/** On phones, header tables become stacked rows. This tags each cell with its column title for the CSS. */
function useStackedTables() {
  useEffect(() => {
    const root = document.querySelector(".content");
    if (!root) return;
    const tag = () => {
      root.querySelectorAll("table").forEach((t) => {
        const heads = Array.from(t.querySelectorAll("thead th")).map((h) => h.textContent ?? "");
        if (heads.length === 0) return;
        t.classList.add("stack");
        t.querySelectorAll("tbody tr").forEach((tr) => {
          Array.from(tr.children).forEach((td, i) => {
            if (!td.hasAttribute("data-label")) td.setAttribute("data-label", heads[i] ?? "");
          });
        });
      });
    };
    tag();
    const obs = new MutationObserver(tag);
    obs.observe(root, { childList: true, subtree: true });
    return () => obs.disconnect();
  }, []);
}

function AccountMenu() {
  const { me, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const name = `${me?.first_name ?? ""} ${me?.last_name ?? ""}`.trim();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { setOpen(false); btn.current?.focus(); }
    };
    const onDown = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onDown);
    box.current?.querySelector<HTMLElement>("[role=menuitem]")?.focus();
    return () => { document.removeEventListener("keydown", onKey); document.removeEventListener("mousedown", onDown); };
  }, [open]);

  const leave = (to: string) => { setOpen(false); logout(); navigate(to); };

  return (
    <div className="acct" ref={box}>
      <button ref={btn} className="acct-btn" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}>
        <Avatar name={name} />
        <span className="acct-name">{me?.first_name}</span>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
      </button>
      {open && (
        <div className="acct-menu" role="menu" aria-label="Account">
          <div className="acct-head">
            <Avatar name={name} />
            <div><strong>{name}</strong><span>{me?.email}</span></div>
          </div>
          <div className="acct-roles">{me?.role_names.map((r) => ROLE_LABEL[r] ?? r).join(" · ")}</div>
          <button role="menuitem" onClick={() => { setOpen(false); navigate("/account"); }}><Icon name="staff" size={16} /> <span>Account details<small>Profile, access, password</small></span></button>
          <button role="menuitem" onClick={() => leave("/login")}><Icon name="user" size={16} /> <span>Switch account<small>Sign out and sign in as someone else</small></span></button>
          <a role="menuitem" href="/" target="_blank" rel="noreferrer"><Icon name="monitor" size={16} /> <span>Public homepage<small>Opens in a new tab</small></span></a>
          <hr />
          <button role="menuitem" className="danger" onClick={() => leave("/")}><Icon name="logout" size={16} /> <span>Sign out</span></button>
        </div>
      )}
    </div>
  );
}

export default function Layout({ items }: { items: NavItem[] }) {
  const { me, branches, branchId, setBranchId, has } = useAuth();
    const { pathname } = useLocation();
  const current = items.find((n) => pathname.startsWith(`/${n.path}`));
  const title = pathname.startsWith("/account") ? "My account" : current?.label ?? "ClinicConnect";
  const groups = [...new Set(items.map((n) => n.group))];
  useStackedTables();
  const [open, setOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const { logout } = useAuth();
  const navigate = useNavigate();
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);
  const fullName = `${me?.first_name ?? ""} ${me?.last_name ?? ""}`.trim();

  return (
    <div className="shell">
      <div className={`scrim ${open ? "show" : ""}`} onClick={() => setOpen(false)} />
      <aside className={open ? "open" : ""} aria-label="Main navigation">
        <button className="brand brand-btn" onClick={() => setLeaving(true)} title="Back to the login page" aria-label="ClinicConnect: back to the login page"><LogoMark /> <span>Clinic<b>Connect</b></span></button>
        <div className="clinic-pill"><span className="live-dot" /><span>{branches.find((b) => b.branch_id === branchId)?.branch_name ?? "No branch"}</span></div>
        <nav>
          {groups.map((g) => (
            <div key={g} className="nav-group">
              <span className="nav-title">{g}</span>
              {items.filter((n) => n.group === g).map((n) => (
                <NavLink key={n.path} to={`/${n.path}`} className={({ isActive }) => (isActive ? "active" : "")}>
                  <Icon name={n.icon} /> {n.label}
                </NavLink>
              ))}
            </div>
          ))}
          {branchId !== null && has("receptionist", "clinic_manager", "system_admin") && (
            <div className="nav-group">
              <span className="nav-title">Waiting room</span>
              <a href={`/display/${branchId}`} target="_blank" rel="noreferrer"><Icon name="monitor" /> Queue screen</a>
            </div>
          )}
        </nav>
        <NavLink to="/account" className="who" title="My account">
          <Avatar name={fullName} />
          <div>
            <strong>{fullName}</strong>
            <span>{me?.role_names.map((r) => ROLE_LABEL[r] ?? r).join(", ")}</span>
          </div>
          <Icon name="user" size={16} />
        </NavLink>
      </aside>
      <main>
        <header className="topbar">
          <div className="lead">
            <button className="icon-btn menu-btn" onClick={() => setOpen(true)} aria-label="Open menu" aria-expanded={open}><Icon name="menu" /></button>
            <div>
              <h2>{title}</h2>
              <span className="date"><b className="welcome">Welcome, {greetingName(me?.role_names, me?.first_name)}</b><span className="today"> · {new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })}</span></span>
            </div>
          </div>
          <div className="row">
            <label className="branch-pick">
              <Icon name="branch" size={16} />
              <select value={branchId ?? ""} onChange={(e) => setBranchId(Number(e.target.value))} disabled={branches.length < 2} aria-label="Branch">
                {branches.map((b) => (
                  <option key={b.branch_id} value={b.branch_id}>{b.branch_name}</option>
                ))}
              </select>
            </label>
            <AccountMenu />
          </div>
        </header>
        <div className="content">
          {branchId === null ? <Empty icon="branch" title="No branch assigned yet">Ask a system admin to assign you to a branch, then sign in again.</Empty> : <Outlet />}
        </div>
      </main>
      {leaving && (
        <Modal title="Back to the login page?" onClose={() => setLeaving(false)}>
          <p className="muted">You will be signed out of ClinicConnect first. Anything unsaved on this page will be lost.</p>
          <div className="row" style={{ justifyContent: "flex-end", gap: 8, marginTop: 16 }}>
            <button onClick={() => setLeaving(false)}>Stay here</button>
            <button className="primary" onClick={() => { logout(); navigate("/login"); }}>Sign out and go to login</button>
          </div>
        </Modal>
      )}
    </div>
  );
}
