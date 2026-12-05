import { greetingName } from "../titles";
import { FormEvent, useState } from "react";

import { api, QueueRow, shortTime, StaffAppointment, ticket, todayIso } from "../api";
import { useAuth } from "../auth";
import { Icon } from "../icons";
import { Avatar, Badge, Card, Empty, ErrorBox, errText, Loading, Modal, Num, useAsync } from "../ui";

export default function QueuePage() {
  const { branchId, has, me } = useAuth();
  const [msg, setMsg] = useState<string | null>(null);
  const [showQr, setShowQr] = useState(false);
  const [ref, setRef] = useState("");
  const isNurse = has("nurse", "doctor");
  const isFront = has("receptionist", "clinic_manager", "system_admin");

  // Refreshes by itself every 10 seconds so the room stays up to date.
  const q = useAsync(() => api.get<QueueRow[]>(`/branches/${branchId}/queue`, { date: todayIso() }), [branchId], 10000);

  // Everyone booked for today who has not checked in yet, with their reference, so reception never has to ask for it.
  const booked = useAsync(() => api.get<StaffAppointment[]>(`/branches/${branchId}/appointments`, { date: todayIso() }), [branchId], 10000);
  const expected = (booked.data ?? []).filter((a) => a.status === "booked").sort((a, b) => a.start_time.localeCompare(b.start_time));

  async function act(fn: () => Promise<unknown>, ok?: string) {
    setMsg(null);
    try {
      await fn();
      if (ok) setMsg(ok);
    } catch (e) {
      setMsg(errText(e));
    }
    void q.reload(true);
    void booked.reload(true);
  }

  async function checkIn(e: FormEvent) {
    e.preventDefault();
    await act(() => api.post(`/branches/${branchId}/check-in`, { appointment_reference: ref.trim() }), "Patient checked in.");
    setRef("");
  }

  const rows = q.data ?? [];
  const waiting = rows.filter((r) => r.queue_status === "waiting");
  const serving = rows.filter((r) => r.queue_status === "called" || r.queue_status === "in_service").sort((a, b) => b.queue_number - a.queue_number);
  const done = rows.filter((r) => r.queue_status === "completed").length;
  const hero = serving[0];
  const longest = waiting.reduce((m, r) => Math.max(m, r.estimated_wait_minutes), 0);

  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const summary =
    waiting.length === 0
      ? hero ? "No one is waiting. Finish the current visit and you are clear." : "The queue is clear. Check-ins will appear here as they arrive."
      : `${waiting.length === 1 ? "1 patient is" : `${waiting.length} patients are`} waiting. Next up is ${ticket(waiting[0].queue_number)}.`;

  return (
    <>
      {msg && <div className="notice" role="status">{msg}</div>}

      <header className="briefing">
        <div>
          <p className="eyebrow">{new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })}</p>
          <h1>{greeting}{me?.first_name ? `, ${greetingName(me.role_names, me.first_name)}` : ""}.</h1>
          <p className="muted">{summary}</p>
        </div>
        <dl className="figures">
          <div><dt>Waiting</dt><dd><Num value={waiting.length} /></dd></div>
          <div><dt>Seen today</dt><dd><Num value={done} /></dd></div>
          <div><dt>Longest wait</dt><dd><Num value={longest} /><small>min</small></dd></div>
        </dl>
      </header>

      <div className={isFront ? "split" : ""}>
        <section className={`stage ${hero?.queue_status === "called" ? "is-called" : ""}`} aria-live="polite">
          <div className="stage-top">
            <span className="eyebrow light"><span className="live-dot" /> Now serving</span>
            {hero && <Badge status={hero.queue_status} />}
          </div>
          <div className="stage-main">
            <div key={hero ? `${hero.queue_id}-${hero.queue_status}` : "none"} className={`stage-ticket ${hero ? "" : "idle"}`}>{hero ? ticket(hero.queue_number) : "--"}</div>
            <div className="stage-info">
              {hero ? (
                <>
                  <strong>{hero.patient_name}</strong>
                  <span>{hero.service_name}</span>
                </>
              ) : (
                <>
                  <strong>{waiting.length > 0 ? "Ready for the next patient" : "No one in the queue"}</strong>
                  <span>{waiting.length > 0 ? `${waiting.length} waiting, next is ${ticket(waiting[0].queue_number)}` : "New check-ins will appear here."}</span>
                </>
              )}
            </div>
          </div>
          {isNurse && (
            <div className="stage-actions">
              <button className="primary" onClick={() => act(() => api.post(`/branches/${branchId}/queue/call-next`), "Next patient called.")} disabled={waiting.length === 0}>
                <Icon name="megaphone" size={16} /> Call next{waiting.length > 0 && ` (${ticket(waiting[0].queue_number)})`}
              </button>
              {hero?.queue_status === "called" && (
                <button onClick={() => act(() => api.patch(`/queue/${hero.queue_id}/status`, { status: "in_service" }))}>Start visit</button>
              )}
              {hero?.queue_status === "in_service" && (
                <button className="primary" onClick={() => act(() => api.post(`/queue/${hero.queue_id}/complete`), "Visit completed.")}><Icon name="check" size={16} /> Complete visit</button>
              )}
            </div>
          )}
        </section>

        {isFront && (
          <section className="card checkin">
            <h3>Check in a patient</h3>
            <p className="muted">Type the reference from the patient's booking, or let them scan the clinic QR code in the app.</p>
            <form onSubmit={checkIn}>
              <input aria-label="Appointment reference" placeholder="APT-5SCT9FGU" value={ref} onChange={(e) => setRef(e.target.value)} required />
              <button className="primary">Check in</button>
            </form>
            <div><button className="sm" onClick={() => setShowQr(true)}><Icon name="monitor" size={16} /> Show check-in QR</button></div>
          </section>
        )}
      </div>

      <Card
        title={`Booked today, not checked in yet${expected.length ? ` (${expected.length})` : ""}`}
        actions={<span className="muted small">Updates every 10 seconds</span>}
      >
        {booked.loading && !booked.data ? <Loading rows={2} /> : expected.length === 0 ? (
          <Empty icon="calendar" title="Nobody is waiting to check in">Everyone booked for today has checked in, or no visits are booked yet.</Empty>
        ) : (
          <table>
            <thead><tr><th>Time</th><th>Patient</th><th>Service</th><th>Reference</th><th></th></tr></thead>
            <tbody>
              {expected.map((a) => (
                <tr key={a.appointment_id}>
                  <td>{shortTime(a.start_time)}</td>
                  <td>{a.patient_name}<div className="muted small">{a.patient_phone}</div></td>
                  <td>{a.service_name}</td>
                  <td><b>{a.appointment_reference}</b></td>
                  <td className="actions">
                    {isFront && <button className="primary sm" onClick={() => void act(() => api.post(`/branches/${branchId}/check-in`, { appointment_reference: a.appointment_reference }), `${a.patient_name} checked in.`)}>Check in</button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>

      {waiting.length > 0 && (
        <section className="lane" aria-label="Waiting patients">
          <div className="lane-head">
            <h3>Up next</h3>
            <span className="muted small">{waiting.length} waiting</span>
          </div>
          <div className="lane-track">
            {waiting.slice(0, 14).map((r, i) => (
              <article key={r.queue_id} className={`tkt ${i === 0 ? "first" : ""}`} style={{ animationDelay: `${i * 45}ms` }}>
                <div className="tkt-main">
                  <span className="tkt-num">{ticket(r.queue_number)}</span>
                  {i === 0 && <span className="tkt-tag">Next</span>}
                </div>
                <div className="tkt-cut" aria-hidden="true" />
                <div className="tkt-body">
                  <strong>{r.patient_name}</strong>
                  <span>{r.service_name}</span>
                  <em>~{r.estimated_wait_minutes} min</em>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      <Card title="Today's visits" actions={<span className="muted small">Updates every 10 seconds</span>}>
        {q.loading && !q.data ? (
          <Loading />
        ) : q.error && !q.data ? (
          <ErrorBox message={q.error} onRetry={() => void q.reload()} />
        ) : rows.length === 0 ? (
          <Empty icon="queue" title="Nobody has checked in yet">Patients appear here as soon as they check in at the desk or with the app.</Empty>
        ) : (
          <table>
            <thead>
              <tr><th>Ticket</th><th>Patient</th><th>Service</th><th>Booked</th><th>Arrived</th><th>Est. wait</th><th>Status</th><th></th></tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.queue_id}>
                  <td><span className="ticket">{ticket(r.queue_number)}</span></td>
                  <td><span className="person"><Avatar name={r.patient_name} /><span>{r.patient_name}<small className="muted">{r.appointment_reference}</small></span></span></td>
                  <td>{r.service_name}</td>
                  <td>{shortTime(r.appointment_time)}</td>
                  <td>{new Date(r.check_in_time).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</td>
                  <td>{r.queue_status === "waiting" ? `${r.estimated_wait_minutes} min` : "-"}</td>
                  <td><Badge status={r.queue_status} /></td>
                  <td className="actions">
                    {(r.queue_status === "waiting" || r.queue_status === "called") && isFront && (
                      <button className="danger sm" onClick={() => window.confirm(`Skip ${r.patient_name}?`) && act(() => api.patch(`/queue/${r.queue_id}/status`, { status: "skipped" }))}>Skip</button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>

      {showQr && <QrModal branchId={branchId!} onClose={() => setShowQr(false)} />}
    </>
  );
}

function QrModal({ branchId, onClose }: { branchId: number; onClose: () => void }) {
  const qr = useAsync(() => api.blobUrl(`/branches/${branchId}/check-in-qr.png`), [branchId]);
  const code = useAsync(() => api.get<{ code: string }>(`/branches/${branchId}/check-in-code`), [branchId]);
  const [copied, setCopied] = useState(false);
  return (
    <Modal title="Scan to check in" onClose={onClose}>
      <div className="qr-wrap">
        {qr.loading ? <Loading /> : qr.error ? <ErrorBox message={qr.error} /> : <img src={qr.data!} alt="Clinic check-in QR code" />}
      </div>
      <p className="muted small">Patients scan this with their phone camera or in the ClinicConnect app. The code changes every day, so show it from here instead of printing it.</p>
      {code.data && (
        <div className="code-line">
          <span className="muted small">Or tell patients who use the website to type this code:</span>
          <code>{code.data.code}</code>
          <button onClick={() => { void navigator.clipboard?.writeText(code.data!.code); setCopied(true); }}>{copied ? "Copied" : "Copy"}</button>
        </div>
      )}
    </Modal>
  );
}
