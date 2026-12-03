import { Navigate, Route, Routes, useLocation } from "react-router-dom";

import type { IconName } from "./icons";

import { Role } from "./api";
import { useAuth } from "./auth";
import Layout from "./Layout";
import AccountPage from "./pages/AccountPage";
import AuditPage from "./pages/AuditPage";
import Home from "./pages/Home";
import DisplayBoard from "./pages/DisplayBoard";
import BranchesPage from "./pages/BranchesPage";
import InventoryPage from "./pages/InventoryPage";
import LoginPage from "./pages/LoginPage";
import QueuePage from "./pages/QueuePage";
import ReportsPage from "./pages/ReportsPage";
import SchedulePage from "./pages/SchedulePage";
import ServicesPage from "./pages/ServicesPage";
import StaffPage from "./pages/StaffPage";

export interface NavItem {
  path: string;
  label: string;
  icon: IconName;
  group: string;
  roles: Role[];
  element: JSX.Element;
}

export const NAV: NavItem[] = [
  { path: "queue", label: "Queue", icon: "queue", group: "Front desk", roles: ["receptionist", "nurse", "doctor", "clinic_manager", "system_admin"], element: <QueuePage /> },
  { path: "schedule", label: "Schedule", icon: "calendar", group: "Front desk", roles: ["receptionist", "nurse", "doctor", "clinic_manager", "system_admin"], element: <SchedulePage /> },
  { path: "inventory", label: "Inventory", icon: "inventory", group: "Clinic", roles: ["inventory_manager", "clinic_manager", "nurse", "doctor", "system_admin"], element: <InventoryPage /> },
  { path: "reports", label: "Reports", icon: "chart", group: "Clinic", roles: ["clinic_manager", "system_admin"], element: <ReportsPage /> },
  { path: "branches", label: "Branches", icon: "branch", group: "Manage", roles: ["clinic_manager", "system_admin"], element: <BranchesPage /> },
  { path: "services", label: "Services", icon: "service", group: "Manage", roles: ["system_admin"], element: <ServicesPage /> },
  { path: "staff", label: "Staff", icon: "staff", group: "Manage", roles: ["system_admin"], element: <StaffPage /> },
  { path: "audit", label: "Audit log", icon: "shield", group: "Manage", roles: ["system_admin"], element: <AuditPage /> },
];

export default function App() {
  return (
    <Routes>
      {/* The waiting-room screen is public on purpose: it shows queue numbers only. */}
      <Route path="/display/:branchId" element={<DisplayBoard />} />
      <Route path="*" element={<Staff />} />
    </Routes>
  );
}

function Staff() {
  const { me, loading, has } = useAuth();
  const { pathname } = useLocation();
  if (loading) return <p className="muted center">Loading…</p>;
  // Visitors see the public homepage; /login (or any staff URL) shows the sign-in.
  if (!me) return pathname === "/" ? <Home /> : <LoginPage />;
  const allowed = NAV.filter((n) => has(...n.roles));
  return (
    <Routes>
      <Route path="account" element={<AccountPage items={allowed} />} />
      <Route element={<Layout items={allowed} />}>
        {allowed.map((n) => (
          <Route key={n.path} path={n.path} element={n.element} />
        ))}
        <Route path="*" element={<Navigate to={allowed[0]?.path ?? "/"} replace />} />
      </Route>
    </Routes>
  );
}
