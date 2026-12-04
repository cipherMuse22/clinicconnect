import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";

import { ApiError, Appointment, PatientQueue, api } from "../api";
import { Icon } from "../icons";
import { Card, ErrorBox, Loading, errText, useAsync } from "../ui";
import { hhmm } from "./fmt";
import Ticket from "./Ticket";

// The browser's built-in QR reader (Chrome and Edge on phones and laptops). Others can paste the code instead.
type Detector = { detect: (v: HTMLVideoElement) => Promise<{ rawValue: string }[]> };
const makeDetector = (): Detector | null => {
  const D = (window as unknown as { BarcodeDetector?: new (o: { formats: string[] }) => Detector }).BarcodeDetector;
  return D ? new D({ formats: ["qr_code"] }) : null;
};
const tokenFrom = (raw: string) => {
  const t = raw.trim();
  return t.includes("checkin/") ? t.split("checkin/").pop()!.trim() : t;
};

export default function CheckInPage() {
  const queue = useAsync(async () => {
    try { return await api.get<PatientQueue>("/me/queue"); } catch (e) { if (e instanceof ApiError && e.status === 404) return null; throw e; }
  }, [], 8000);
  const appts = useAsync(() => api.get<Appointment[]>("/me/appointments"), []);
  const [code, setCode] = useState("");
  const [ref, setRef] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  const today = new Date().toLocaleDateString("en-CA");
  const todays = (appts.data ?? []).filter((a) => a.status === "booked" && a.slot_date === today);
  const canScan = !!makeDetector() && !!navigator.mediaDevices?.getUserMedia;

  async function submit(token: string) {
    setBusy(true);
    setError(null);
    try {
      let branchToken = tokenFrom(token);
      // The code is "<clinic number>.<letters and digits>". If only the second part was typed, add the number from the chosen visit.
      const chosen = todays.find((a) => a.appointment_reference === ref) ?? (todays.length === 1 ? todays[0] : undefined);
      if (!branchToken.includes(".") && chosen) branchToken = `${chosen.branch_id}.${branchToken}`;
      await api.post("/me/check-in", { branch_token: branchToken, appointment_reference: ref || undefined });
      setCode("");
      queue.reload(true);
      appts.reload(true);
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy(false);
    }
  }

  // Camera scanning: look at the video a few times a second until a code is read, then check in with it.
  useEffect(() => {
    if (!scanning) return;
    const detector = makeDetector();
    let stream: MediaStream | null = null;
    let timer = 0;
    let stopped = false;
    navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } }).then((s) => {
      if (stopped) { s.getTracks().forEach((t) => t.stop()); return; }
      stream = s;
      if (video.current) { video.current.srcObject = s; void video.current.play(); }
      timer = window.setInterval(async () => {
        if (!video.current || !detector) return;
        const found = await detector.detect(video.current).catch(() => []);
        if (found[0]) { window.clearInterval(timer); setScanning(false); void submit(found[0].rawValue); }
      }, 400);
    }).catch(() => { setScanning(false); setError("The camera could not be opened. Paste the clinic code instead."); });
    return () => { stopped = true; window.clearInterval(timer); stream?.getTracks().forEach((t) => t.stop()); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scanning]);

  const live = queue.data && !["completed", "cancelled", "skipped"].includes(queue.data.queue_status);
  if (queue.loading && !queue.data) return <Loading />;
  if (live && queue.data) {
    return (
      <>
        <section className="p-hero"><h1>You are checked in</h1><p>Keep this page open. It updates by itself.</p></section>
        <Ticket q={queue.data} />
      </>
    );
  }

  return (
    <>
      <section className="p-hero"><h1>Check in</h1><p>Arrived at the clinic? Scan the QR code at reception, or type the clinic code, to get your queue number.</p></section>
      <div className="notice rule-note" role="note">
        <Icon name="clock" size={18} />
        <span><b>Check-in opens one hour before your appointment.</b> You can check in from then until 30 minutes after your slot ends. Earlier than that, the code will not work yet.</span>
      </div>
      {queue.data && <Card><p className="muted">Your last ticket today is finished. Book another visit if you need one.</p><Link className="btn primary" to="/book">Book a visit</Link></Card>}
      <Card title="Today's visits">
        {appts.loading ? <Loading rows={1} /> : todays.length === 0 ? (
          <p className="muted">You have nothing booked for today. <Link className="link" to="/book">Book a visit</Link></p>
        ) : (
          <ul className="p-list">
            {todays.map((a) => (
              <li key={a.appointment_id}>
                {todays.length > 1 && <input type="radio" name="appt" aria-label={`Check in for ${a.service_name}`} checked={ref === a.appointment_reference} onChange={() => setRef(a.appointment_reference)} />}
                <Icon name="calendar" size={16} /> <b>{hhmm(a.start_time)}</b> {a.service_name} · {a.branch_name}
              </li>
            ))}
          </ul>
        )}
      </Card>
      <Card title="Clinic code">
        {error && <ErrorBox message={error} />}
        {scanning ? (
          <div className="p-scan"><video ref={video} muted playsInline /><button onClick={() => setScanning(false)}>Stop camera</button></div>
        ) : canScan && (
          <button className="primary" onClick={() => { setError(null); setScanning(true); }}><Icon name="queue" size={16} /> Scan the QR code</button>
        )}
        <form className="p-code" onSubmit={(e) => { e.preventDefault(); if (code.trim()) void submit(code); }}>
          <label>{canScan ? "Or type the clinic code" : "Clinic code (from the reception screen)"}
            <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="2.7d82cbb2d8ccb48e6a4c" autoComplete="off" spellCheck={false} />
          </label>
          <button className="primary" disabled={busy || !code.trim() || (todays.length > 1 && !ref)}>{busy ? "Please wait…" : "Check in"}</button>
        </form>
        {todays.length > 1 && !ref && <p className="muted small">You have several visits today. Choose which one above.</p>}
        <p className="muted small">The code changes every day and belongs to one clinic, so it only works at that clinic, from about an hour before your visit. Reception can show it to you on their screen.</p>
      </Card>
    </>
  );
}
