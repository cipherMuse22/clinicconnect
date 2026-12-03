import { useState } from "react";

import { api, AppointmentReport, BranchPerformance, pct, QueueReport, SystemSummary } from "../api";
import { useAuth } from "../auth";
import { AreaChart, BarList, Donut } from "../charts";
import { Card, ErrorBox, Loading, StatCard, useAsync } from "../ui";

const iso = (d: Date) => d.toLocaleDateString("en-CA");
const daysAgo = (n: number) => iso(new Date(Date.now() - n * 86400000));

export default function ReportsPage() {
  const { branchId, has } = useAuth();
  const [from, setFrom] = useState(daysAgo(29));
  const [to, setTo] = useState(iso(new Date()));
  const admin = has("system_admin");

  const appts = useAsync(() => api.get<AppointmentReport>("/reports/appointments", { branch_id: branchId ?? undefined, from, to }), [branchId, from, to]);
  const queue = useAsync(() => api.get<QueueReport>("/reports/queue", { branch_id: branchId ?? undefined, from, to }), [branchId, from, to]);
  const perf = useAsync(() => api.get<BranchPerformance[]>("/reports/branch-performance", { from, to }), [from, to]);
  const summary = useAsync(() => (admin ? api.get<SystemSummary>("/reports/system-summary") : Promise.resolve(null)), [admin]);

  const t = appts.data?.totals;
  return (
    <>
      <div className="toolbar">
        <p className="muted small">Counts and averages only, no patient details. The branch picker (top right) filters the appointment and queue sections.</p>
        <div className="row">
          <label className="row">From <input type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} /></label>
          <label className="row">To <input type="date" value={to} min={from} max={iso(new Date())} onChange={(e) => setTo(e.target.value)} /></label>
        </div>
      </div>

      {summary.data && (
        <div className="stats stats-wide">
          <StatCard icon="user" label="Patients" value={summary.data.patients} />
          <StatCard icon="calendar" label="Appointments today" value={summary.data.appointments_today} hint={`${summary.data.appointments_this_month} this month`} />
          <StatCard icon="queue" label="Check-ins today" value={summary.data.queue_check_ins_today} tone="green" />
          <StatCard icon="alert" label="Low stock items" value={summary.data.low_stock_items} tone={summary.data.low_stock_items > 0 ? "amber" : "green"} />
        </div>
      )}

      {appts.loading ? <Loading /> : appts.error ? <ErrorBox message={appts.error} onRetry={() => void appts.reload()} /> : appts.data && t && (
        <>
          <div className="stats stats-wide">
            <StatCard icon="calendar" label="Appointments" value={t.total} />
            <StatCard icon="check" label="Completed" value={t.completed} hint={pct(appts.data.completion_rate)} tone="green" />
            <StatCard icon="x" label="Cancelled" value={t.cancelled} hint={pct(appts.data.cancellation_rate)} tone="amber" />
            <StatCard icon="alert" label="No-shows" value={t.no_show} tone="red" />
          </div>
          <div className="grid-2">
            <Card title="Appointments per day">
              <AreaChart data={appts.data.by_day.map((d) => ({ label: d.date.slice(5), value: d.total }))} />
            </Card>
            <Card title="Outcomes">
              <Donut
                centre={t.total}
                caption="appointments"
                slices={[
                  { label: "Completed", value: t.completed, color: "var(--success)" },
                  { label: "Still to come", value: t.pending, color: "var(--primary)" },
                  { label: "Cancelled", value: t.cancelled, color: "var(--warning)" },
                  { label: "No-show", value: t.no_show, color: "var(--danger)" },
                ]}
              />
            </Card>
          </div>
          <div className="grid-2">
            <Card title="Busiest services">
              <BarList rows={[...appts.data.by_service].sort((a, b) => b.total - a.total).slice(0, 8).map((s) => ({ label: s.name, value: s.total }))} />
            </Card>
            <Card title="Queue">
              {queue.loading ? <Loading /> : queue.error ? <ErrorBox message={queue.error} /> : queue.data && (
                <div className="stats">
                  <StatCard icon="queue" label="Checked in" value={queue.data.checked_in} />
                  <StatCard icon="clock" label="Average wait" value={queue.data.avg_wait_minutes === null ? "-" : `${queue.data.avg_wait_minutes} min`} tone="amber" />
                  <StatCard icon="service" label="Average visit" value={queue.data.avg_service_minutes === null ? "-" : `${queue.data.avg_service_minutes} min`} tone="green" />
                </div>
              )}
            </Card>
          </div>
        </>
      )}

      <Card title="Branch comparison">
        {perf.loading ? <Loading /> : perf.error ? <ErrorBox message={perf.error} /> : (
          <table>
            <thead><tr><th>Branch</th><th className="num">Appointments</th><th className="num">Completed</th><th className="num">Cancelled</th><th className="num">No-show</th><th className="num">Avg wait</th></tr></thead>
            <tbody>
              {perf.data?.map((b) => (
                <tr key={b.branch_id}>
                  <td>{b.branch_name}</td>
                  <td className="num">{b.appointments.total}</td>
                  <td className="num">{pct(b.completion_rate)}</td>
                  <td className="num">{pct(b.cancellation_rate)}</td>
                  <td className="num">{pct(b.no_show_rate)}</td>
                  <td className="num">{b.avg_wait_minutes === null ? "-" : `${b.avg_wait_minutes} min`}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </>
  );
}
