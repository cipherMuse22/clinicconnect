import { PatientQueue, shortTime, ticket } from "../api";
import { Icon } from "../icons";

const STEPS = ["Checked in", "Waiting", "Your turn", "Done"];
const stepOf = (s: string) => ({ waiting: 1, called: 2, in_service: 3, completed: 4 } as Record<string, number>)[s] ?? 1;

/** The boarding-pass style queue ticket: big number, how many are ahead, and a four-step tracker. */
export default function Ticket({ q }: { q: PatientQueue }) {
  const called = q.queue_status === "called";
  const at = stepOf(q.queue_status);
  const sub = called ? "Please go to the nurse now."
    : q.queue_status === "waiting" ? `${q.people_ahead} ${q.people_ahead === 1 ? "person" : "people"} ahead of you · about ${q.estimated_wait_minutes} min`
    : q.queue_status === "cancelled" || q.queue_status === "skipped" ? "This ticket is no longer active. Ask at reception." : q.queue_status === "completed" ? "All done. Thank you for visiting." : "You are being seen now.";
  return (
    <div className={`pticket ${called ? "called" : ""}`} aria-live="polite">
      <div className="pticket-top"><Icon name={called ? "megaphone" : "queue"} size={17} /> {called ? "It is your turn" : "Your number"}</div>
      <div className="pticket-num">{ticket(q.queue_number)}</div>
      <div className="pticket-cut" aria-hidden="true" />
      <p className="pticket-sub">{sub}</p>
      <dl className="pticket-meta">
        <div><dt>Clinic</dt><dd>{q.branch_name}</dd></div>
        <div><dt>Service</dt><dd>{q.service_name}</dd></div>
        <div><dt>Booked for</dt><dd>{shortTime(q.appointment_time)}</dd></div>
        <div><dt>Reference</dt><dd>{q.appointment_reference}</dd></div>
      </dl>
      <ol className="track" aria-label="Progress">
        {STEPS.map((s, i) => <li key={s} className={i < at ? "done" : i === at ? "now" : ""}><i />{s}</li>)}
      </ol>
      <p className="pticket-note">Estimate only. Actual waiting time may differ.</p>
    </div>
  );
}
