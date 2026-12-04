import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import { Appointment, api } from "../api";
import { Badge, Card, Empty, ErrorBox, Loading, Modal, errText, useAsync } from "../ui";
import { hhmm, longDate, STATUS_TEXT } from "./fmt";

export default function VisitsPage() {
  const navigate = useNavigate();
  const list = useAsync(() => api.get<Appointment[]>("/me/appointments"), []);
  const [cancelling, setCancelling] = useState<Appointment | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const today = new Date().toLocaleDateString("en-CA");
  const all = list.data ?? [];
  const key = (a: Appointment) => a.slot_date + a.start_time;
  const upcoming = all.filter((a) => ["booked", "checked_in", "in_progress"].includes(a.status) && a.slot_date >= today).sort((a, b) => key(a).localeCompare(key(b)));
  const past = all.filter((a) => !upcoming.includes(a)).sort((a, b) => key(b).localeCompare(key(a)));

  async function cancel() {
    if (!cancelling) return;
    setBusy(true);
    setError(null);
    try {
      await api.post(`/me/appointments/${cancelling.appointment_id}/cancel`, {});
      setCancelling(null);
      list.reload(true);
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy(false);
    }
  }

  const row = (a: Appointment, actions: boolean) => (
    <li key={a.appointment_id} className="p-visit">
      <div className="p-visit-when"><b>{longDate(a.slot_date)}</b><span>{hhmm(a.start_time)}</span></div>
      <div className="p-visit-what"><strong>{a.service_name}</strong><span className="muted">{a.branch_name} · {a.appointment_reference}</span></div>
      <Badge status={a.status}>{STATUS_TEXT[a.status] ?? a.status}</Badge>
      {actions && a.status === "booked" && (
        <div className="row">
          <button onClick={() => navigate("/book", { state: { reschedule: a } })}>Move</button>
          <button className="danger" onClick={() => { setError(null); setCancelling(a); }}>Cancel</button>
        </div>
      )}
    </li>
  );

  return (
    <>
      <section className="p-hero"><h1>My visits</h1><p>Your bookings, past and future.</p></section>
      {list.error && <ErrorBox message={list.error} onRetry={() => list.reload()} />}
      <Card title="Upcoming" actions={<Link className="btn primary" to="/book">Book a visit</Link>}>
        {list.loading ? <Loading /> : upcoming.length === 0 ? <Empty icon="calendar" title="Nothing booked">Book a visit and it will show up here.</Empty> : <ul className="p-visits">{upcoming.map((a) => row(a, true))}</ul>}
      </Card>
      {past.length > 0 && <Card title="History"><ul className="p-visits">{past.map((a) => row(a, false))}</ul></Card>}
      {cancelling && (
        <Modal title="Cancel this visit?" onClose={() => setCancelling(null)}>
          <p>{cancelling.service_name} at {cancelling.branch_name}, {longDate(cancelling.slot_date)} at {hhmm(cancelling.start_time)}.</p>
          <p className="muted small">Visits cannot be cancelled in the last 2 hours before the start.</p>
          {error && <ErrorBox message={error} />}
          <div className="row end"><button onClick={() => setCancelling(null)}>Keep it</button><button className="primary danger-solid" disabled={busy} onClick={cancel}>{busy ? "Please wait…" : "Cancel visit"}</button></div>
        </Modal>
      )}
    </>
  );
}
