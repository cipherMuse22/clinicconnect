import { ReactNode, useCallback, useEffect, useRef, useState } from "react";

import { ApiError, initials } from "./api";
import { Icon, IconName } from "./icons";

export const errText = (e: unknown) => (e instanceof ApiError ? e.message : "Something went wrong. Please try again.");

/** Runs a loader, re-runs when deps change, and can refresh quietly (no spinner) with reload(). */
export function useAsync<T>(loader: () => Promise<T>, deps: unknown[], pollMs?: number) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const loaderRef = useRef(loader);
  loaderRef.current = loader;

  const reload = useCallback(async (quiet = false) => {
    if (!quiet) setLoading(true);
    try {
      setData(await loaderRef.current());
      setError(null);
    } catch (e) {
      setError(errText(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
    if (!pollMs) return;
    const t = setInterval(() => void reload(true), pollMs);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return { data, error, loading, reload };
}

/** Skeleton rows while data loads (calmer than a spinner, and keeps the page from jumping). */
export function Loading({ rows = 4 }: { rows?: number }) {
  return (
    <div className="skeleton" role="status" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => <i key={i} />)}
    </div>
  );
}

/** Friendly empty state: say what is missing and, where possible, what to do about it. */
export function Empty({ icon = "inbox", title, children, action }: { icon?: IconName; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="empty">
      <span className="empty-icon"><Icon name={icon} size={22} /></span>
      <strong>{title}</strong>
      {children && <p>{children}</p>}
      {action && <div className="row">{action}</div>}
    </div>
  );
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="error" role="alert">
      <Icon name="alert" size={18} />
      <span>{message}</span>
      {onRetry && <button className="link" onClick={onRetry}>Try again</button>}
    </div>
  );
}

export function Badge({ status, children }: { status: string; children?: ReactNode }) {
  return <span className={`badge b-${status}`}>{children ?? status.replace("_", " ")}</span>;
}

export function Card({ title, actions, children }: { title?: string; actions?: ReactNode; children: ReactNode }) {
  return (
    <section className="card">
      {(title || actions) && (
        <header>
          <h3>{title}</h3>
          <div className="row">{actions}</div>
        </header>
      )}
      {children}
    </section>
  );
}

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  // Esc closes, focus moves into the dialog, and goes back to the button that opened it.
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    box.current?.querySelector<HTMLElement>("input:not([type=radio]):not([type=checkbox]), select, textarea")?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      opener?.focus?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div className="backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={title} ref={box}>
        <header>
          <h3>{title}</h3>
          <button onClick={onClose} aria-label="Close"><Icon name="x" size={18} /></button>
        </header>
        {children}
      </div>
    </div>
  );
}

/** The page title lives in the top bar, so this is a short description on the left and the page-level controls on the right. */
export function PageHeader({ description, children }: { title?: string; description?: ReactNode; children?: ReactNode }) {
  if (!children && !description) return null;
  return (
    <div className="toolbar">
      {description ? <p className="muted toolbar-note">{description}</p> : <span />}
      <div className="row">{children}</div>
    </div>
  );
}

export function StatCard({ icon, label, value, hint, tone = "blue" }: { icon: IconName; label: string; value: string | number; hint?: string; tone?: "blue" | "green" | "amber" | "red" }) {
  return (
    <div className={`stat tone-${tone}`}>
      <span className="stat-label"><Icon name={icon} size={16} /> {label}</span>
      <strong className="stat-value">{typeof value === "number" ? <Num value={value} /> : value}</strong>
      {hint && <span className="stat-hint">{hint}</span>}
    </div>
  );
}

export function Avatar({ name }: { name: string }) {
  return <span className="avatar" aria-hidden="true">{initials(name)}</span>;
}

/** Counts a number up (or down) to its target. Respects "reduce motion". */
export function useCountUp(target: number, ms = 700) {
  const [v, setV] = useState(0);
  const from = useRef(0);
  useEffect(() => {
    const reduce = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce || from.current === target) {
      from.current = target;
      setV(target);
      return;
    }
    const start = from.current;
    const t0 = performance.now();
    let raf = 0;
    const tick = (t: number) => {
      const k = Math.min(1, (t - t0) / ms);
      setV(Math.round(start + (target - start) * (1 - Math.pow(1 - k, 3))));
      if (k < 1) raf = requestAnimationFrame(tick);
      else from.current = target;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, ms]);
  return v;
}

export function Num({ value }: { value: number }) {
  return <>{useCountUp(value)}</>;
}
