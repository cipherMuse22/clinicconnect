import { useEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";

import { api } from "../api";
import { useAuth } from "../auth";
import { Icon, IconName, LogoMark } from "../icons";
import { useForcedLight } from "../theme";
import { Avatar, Modal, useAsync } from "../ui";

const TABS: { to: string; label: string; icon: IconName; end?: boolean }[] = [
  { to: "/", label: "Home", icon: "monitor", end: true },
  { to: "/book", label: "Book", icon: "plus" },
  { to: "/visits", label: "Visits", icon: "calendar" },
  { to: "/check-in", label: "Check in", icon: "queue" },
  { to: "/clinics", label: "Clinics", icon: "branch" },
  { to: "/alerts", label: "Alerts", icon: "bell" },
];

/** The frame every signed-in patient page sits in: top bar, tabs (a bottom bar on phones) and the footer. */
export default function PatientLayout() {
  useForcedLight();
  const { patient, logout } = useAuth();
  const navigate = useNavigate();
  const [menu, setMenu] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const unread = useAsync(() => api.get<{ unread: number }>("/me/notifications/unread-count"), [], 30000);
  const count = unread.data?.unread ?? 0;
  const name = `${patient?.first_name ?? ""} ${patient?.last_name ?? ""}`.trim();

  useEffect(() => {
    if (!menu) return;
    const onDown = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setMenu(false); };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMenu(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("mousedown", onDown); document.removeEventListener("keydown", onKey); };
  }, [menu]);

  return (
    <div className="portal">
      <header className="p-top">
        <div className="p-top-in">
          <button className="p-brand" onClick={() => setConfirm(true)} title="Sign out and go to the homepage" aria-label="ClinicConnect: sign out and return to the homepage">
            <LogoMark size={30} /> <span>Clinic<b>Connect</b></span>
          </button>
          <nav className="p-tabs" aria-label="Main">
            {TABS.map((t) => (
              <NavLink key={t.to} to={t.to} end={t.end} className={({ isActive }) => (isActive ? "active" : "")}>
                <span className="p-ico"><Icon name={t.icon} size={19} />{t.to === "/alerts" && count > 0 && <i className="p-dot">{count > 9 ? "9+" : count}</i>}</span>
                <span>{t.label}</span>
              </NavLink>
            ))}
          </nav>
          <div className="p-acct" ref={box}>
            <button className="acct-btn" aria-haspopup="menu" aria-expanded={menu} onClick={() => setMenu(!menu)}>
              <Avatar name={name} /><span className="acct-name">{patient?.first_name}</span>
            </button>
            {menu && (
              <div className="acct-menu" role="menu">
                <div className="acct-head"><Avatar name={name} /><div><strong>{name}</strong><span>{patient?.email}</span></div></div>
                <button role="menuitem" onClick={() => { setMenu(false); navigate("/account"); }}><Icon name="user" size={16} /> <span>My account<small>Details and membership card</small></span></button>
                <button role="menuitem" onClick={() => { setMenu(false); logout(); navigate("/login"); }}><Icon name="logout" size={16} /> <span>Sign out</span></button>
              </div>
            )}
          </div>
        </div>
      </header>
      <main className="p-main"><Outlet /></main>
      <footer className="p-foot">
        <img className="caduceus-foot" src="/img/caduceus.png" alt="" aria-hidden="true" />
        <p>© {new Date().getFullYear()} ClinicConnect. All rights reserved. Designed and built by Mercy Mothata.</p>
      </footer>
      {confirm && (
        <Modal title="Leave ClinicConnect?" onClose={() => setConfirm(false)}>
          <p>You will be signed out and taken to the homepage.</p>
          <div className="row end">
            <button onClick={() => setConfirm(false)}>Stay signed in</button>
            <button className="primary" onClick={() => { logout(); navigate("/"); }}>Sign out</button>
          </div>
        </Modal>
      )}
    </div>
  );
}

export const PLink = Link;
