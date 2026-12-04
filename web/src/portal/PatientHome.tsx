import { Link } from "react-router-dom";

import { Alert, Appointment, ApiError, PatientQueue, api, shortTime } from "../api";
import { useAuth } from "../auth";
import { Icon } from "../icons";
import { Badge, Card, Loading, useAsync } from "../ui";
import { hhmm, longDate, STATUS_TEXT } from "./fmt";
import Ticket from "./Ticket";

export default function PatientHome() {
  const { patient } = useAuth();
  const queue = useAsync(async () => {
    try { return await api.get<PatientQueue>("/me/queue"); } catch (e) { if (e instanceof ApiError && e.status === 404) return null; throw e; }
  }, [], 10000);
  const appts = useAsync(() => api.get<Appointment[]>("/me/appointments"), []);
  const alerts = useAsync(() => api.get<Alert[]>("/me/notifications"), []);
  const today = new Date().toLocaleDateString("en-CA");
  const upcoming = (appts.data ?? []).filter((a) => ["booked", "checked_in"].includes(a.status) && a.slot_date >= today)
    .sort((a, b) => (a.slot_date + a.start_time).localeCompare(b.slot_date + b.start_time));
  const next = upcoming[0];
  const liveTicket = queue.data && !["completed", "cancelled", "skipped"].includes(queue.data.queue_status);
  const fresh = (alerts.data ?? []).filter((a) => !a.read).slice(0, 3);

  return (
    <>
      <section className="p-hero">
        <h1>Hello, {patient?.first_name}</h1>
        <p>{liveTicket ? "You are in the queue. Your ticket is below." : next ? "Here is your next visit." : "Book a visit in a minute, and skip the long wait."}</p>
      </section>

      {liveTicket && queue.data && <Ticket q={queue.data} />}

      {!liveTicket && (
        <Card title="Next visit" actions={<Link className="link" to="/visits">All visits</Link>}>
          {appts.loading ? <Loading rows={2} /> : next ? (
            <div className="p-next">
              <div><strong>{next.service_name}</strong><span className="muted">{next.branch_name}</span></div>
              <div className="p-when"><b>{longDate(next.slot_date)}</b><span>{hhmm(next.start_time)}</span></div>
              <Badge status={next.status}>{STATUS_TEXT[next.status] ?? next.status}</Badge>
              {next.slot_date === today && <Link className="btn primary" to="/check-in">Check in</Link>}
            </div>
          ) : (
            <div className="p-none"><p className="muted">You have no upcoming visits.</p><Link className="btn primary" to="/book"><Icon name="plus" size={16} /> Book a visit</Link></div>
          )}
        </Card>
      )}

      <div className="p-actions">
        <Link to="/book"><Icon name="plus" size={22} /><strong>Book a visit</strong><span>Pick a clinic, service and time</span></Link>
        <Link to="/check-in"><Icon name="queue" size={22} /><strong>Check in</strong><span>Tell the clinic you have arrived</span></Link>
        <Link to="/clinics"><Icon name="branch" size={22} /><strong>Clinics</strong><span>Addresses and opening hours</span></Link>
      </div>

      {fresh.length > 0 && (
        <Card title="New alerts" actions={<Link className="link" to="/alerts">See all</Link>}>
          <ul className="p-list">{fresh.map((a) => <li key={a.notification_id}><Icon name="bell" size={16} /> {a.message}</li>)}</ul>
        </Card>
      )}
      {queue.data && !liveTicket && <p className="muted small p-foot-note">Last ticket today: {shortTime(queue.data.appointment_time)} at {queue.data.branch_name}.</p>}
    </>
  );
}
