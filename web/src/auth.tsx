import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from "react";

import { api, ApiError, Branch, Me, PatientMe, Role, setUnauthorizedHandler, tokenStore } from "./api";

interface AuthValue {
  me: Me | null; // signed-in staff member
  patient: PatientMe | null; // signed-in patient (a person is one or the other)
  loading: boolean;
  branches: Branch[]; // only the branches this person may work in
  branchId: number | null;
  setBranchId: (id: number) => void;
  has: (...roles: Role[]) => boolean;
  logout: () => void;
  /** Signs in as staff or as a patient: the right one is found from the email and password. Returns which. */
  signIn: (email: string, password: string) => Promise<"staff" | "patient">;
  refresh: () => Promise<void>; // reload my branches after creating or changing one
  notice: string | null;
}

const Ctx = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [me, setMe] = useState<Me | null>(null);
  const [patient, setPatient] = useState<PatientMe | null>(null);
  const [loading, setLoading] = useState(true);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [branchId, setBranchIdState] = useState<number | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const logout = useCallback(() => {
    const refresh = tokenStore.refresh();
    if (refresh) void api.post("/auth/logout", { refresh_token: refresh }).catch(() => {}); // end the session on the server too
    tokenStore.clear();
    setMe(null);
    setPatient(null);
    setBranches([]);
    setBranchIdState(null);
  }, []);

  const loadProfile = useCallback(async () => {
    const profile = await api.get<Me>("/auth/staff/me");
    const all = await api.get<Branch[]>("/branches");
    const isAdmin = profile.role_names.includes("system_admin");
    const mine = all.filter((b) => isAdmin || profile.branch_ids.includes(b.branch_id));
    setMe(profile);
    setBranches(mine);
    const saved = Number(localStorage.getItem("cc_branch"));
    setBranchIdState(mine.find((b) => b.branch_id === saved)?.branch_id ?? mine[0]?.branch_id ?? null);
  }, []);

  const loadPatient = useCallback(async () => {
    setPatient(await api.get<PatientMe>("/me"));
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      setNotice("Your session expired. Please sign in again.");
      logout();
    });
    if (!tokenStore.get()) {
      setLoading(false);
      return;
    }
    (tokenStore.kind() === "patient" ? loadPatient() : loadProfile())
      .catch(() => logout())
      .finally(() => setLoading(false));
  }, [loadProfile, loadPatient, logout]);

  const value = useMemo<AuthValue>(
    () => ({
      me,
      patient,
      loading,
      branches,
      branchId,
      notice,
      setBranchId: (id) => {
        localStorage.setItem("cc_branch", String(id));
        setBranchIdState(id);
      },
      has: (...roles) => !!me && roles.some((r) => me.role_names.includes(r)),
      signIn: async (email, password) => {
        const creds = { email: email.trim(), password };
        type Tokens = { access_token: string; refresh_token?: string };
        let kind: "staff" | "patient" = "staff";
        let t: Tokens;
        try {
          t = await api.post<Tokens>("/auth/staff/login", creds);
        } catch (e) {
          // Not a staff account (or wrong password): try the patient account. A lock-out message is shown as it is.
          if (!(e instanceof ApiError) || e.status === 429 || e.status === 0) throw e;
          try {
            t = await api.post<Tokens>("/auth/login", creds);
            kind = "patient";
          } catch (e2) {
            throw e2 instanceof ApiError && e2.status === 401 ? e : e2;
          }
        }
        tokenStore.set(t.access_token, t.refresh_token, kind);
        setNotice(null);
        if (kind === "patient") await loadPatient();
        else await loadProfile();
        return kind;
      },
      refresh: loadProfile,
      logout,
    }),
    [me, patient, loading, branches, branchId, notice, loadProfile, loadPatient, logout],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth(): AuthValue {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAuth must be used inside AuthProvider");
  return v;
}
