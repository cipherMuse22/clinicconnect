import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";

import { Appointment, Branch, BranchService, Slot, api, todayIso } from "../api";
import { Icon } from "../icons";
import { Card, Empty, ErrorBox, Loading, errText, useAsync } from "../ui";
import { addDays, dayNum, hhmm, longDate, weekdayShort } from "./fmt";

/** Book (or, when opened from a visit, move) an appointment: clinic → service → day → time. */
export default function BookPage() {
  const navigate = useNavigate();
  const moving = (useLocation().state as { reschedule?: Appointment } | null)?.reschedule;
  // Moving a visit keeps the same clinic and service: only the day and time change.
  const [pickedBranch, setBranch] = useState<Branch | null>(null);
  const [pickedService, setService] = useState<BranchService | null>(null);
  const branch = moving ? ({ branch_id: moving.branch_id, branch_name: moving.branch_name } as Branch) : pickedBranch;
  const service = moving ? ({ service_id: moving.service_id, service_name: moving.service_name, available: true, in_stock: true } as BranchService) : pickedService;
  const [day, setDay] = useState(todayIso());
  const [slot, setSlot] = useState<Slot | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<Appointment | null>(null);

  // After each choice, glide down to the next step so nobody has to hunt for it.
  const serviceStep = useRef<HTMLDivElement>(null);
  const timeStep = useRef<HTMLDivElement>(null);
  const confirmBar = useRef<HTMLDivElement>(null);
  const glide = (el: HTMLElement | null) => el?.scrollIntoView({ behavior: "smooth", block: "start" });
  useEffect(() => { if (pickedBranch) setTimeout(() => glide(serviceStep.current), 120); }, [pickedBranch?.branch_id]);
  useEffect(() => { if (pickedService) setTimeout(() => glide(timeStep.current), 120); }, [pickedService?.service_id]);
  useEffect(() => { if (slot) setTimeout(() => glide(confirmBar.current), 120); }, [slot?.slot_id]);

  const branches = useAsync(() => api.get<Branch[]>("/branches"), []);
  const services = useAsync(() => (branch ? api.get<BranchService[]>(`/branches/${branch.branch_id}/services`) : Promise.resolve([])), [branch?.branch_id]);
  const slots = useAsync(
    () => (branch && service ? api.get<Slot[]>(`/branches/${branch.branch_id}/services/${service.service_id}/slots`, { date: day }) : Promise.resolve([])),
    [branch?.branch_id, service?.service_id, day],
  );


  async function confirm() {
    if (!slot) return;
    setBusy(true);
    setError(null);
    try {
      const a = moving
        ? await api.post<Appointment>(`/me/appointments/${moving.appointment_id}/reschedule`, { new_slot_id: slot.slot_id })
        : await api.post<Appointment>("/me/appointments", { slot_id: slot.slot_id });
      setDone(a);
    } catch (e) {
      setError(errText(e));
      slots.reload(true);
      setSlot(null);
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <Card>
        <div className="p-done">
          <span className="p-done-ico"><Icon name="check" size={30} /></span>
          <h2>{moving ? "Visit moved" : "You are booked"}</h2>
          <p><b>{done.service_name}</b> at {done.branch_name}</p>
          <p>{longDate(done.slot_date)} at {hhmm(done.start_time)}</p>
          <p className="muted">Your reference: <b>{done.appointment_reference}</b></p>
          <p className="notice rule-note"><b>Remember:</b> check in from one hour before your appointment, using the clinic code at reception.</p>
          <div className="row center"><Link className="btn primary" to="/visits">My visits</Link><Link className="btn" to="/">Home</Link></div>
        </div>
      </Card>
    );
  }

  const days = Array.from({ length: 14 }, (_, i) => addDays(todayIso(), i));
  return (
    <>
      <section className="p-hero"><h1>{moving ? "Move your visit" : "Book a visit"}</h1><p>{moving ? `${moving.service_name} at ${moving.branch_name}. Choose a new day and time.` : "Choose a clinic, a service, then a time that suits you."}</p></section>
      {error && <ErrorBox message={error} />}

      {!moving && (
        <Card title="1. Clinic">
          {branches.loading ? <Loading rows={2} /> : branches.error ? <ErrorBox message={branches.error} onRetry={() => branches.reload()} /> : (
            <div className="p-choices">
              {(branches.data ?? []).filter((b) => b.status === "active").map((b) => (
                <button key={b.branch_id} className={`p-choice ${branch?.branch_id === b.branch_id ? "on" : ""}`} onClick={() => { setBranch(b); setService(null); setSlot(null); }}>
                  <Icon name="branch" size={18} /><strong>{b.branch_name}</strong><span>{b.address}</span>
                </button>
              ))}
            </div>
          )}
        </Card>
      )}

      {!moving && branch && (
        <div ref={serviceStep} className="p-step"><Card title="2. Service">
          {services.loading ? <Loading rows={3} /> : (
            <div className="p-choices">
              {(services.data ?? []).map((s) => {
                const ok = s.available && s.in_stock;
                return (
                  <button key={s.service_id} disabled={!ok} className={`p-choice ${service?.service_id === s.service_id ? "on" : ""}`} onClick={() => { setService(s); setSlot(null); }}>
                    <Icon name="service" size={18} /><strong>{s.service_name}</strong>
                    <span>{ok ? `${s.estimated_duration_min} min` : "Not available right now"}</span>
                  </button>
                );
              })}
            </div>
          )}
        </Card></div>
      )}

      {branch && service && (
        <div ref={timeStep} className="p-step"><Card title={moving ? "New day and time" : "3. Day and time"}>
          <div className="p-days" role="group" aria-label="Day">
            {days.map((d) => <button key={d} className={d === day ? "on" : ""} onClick={() => { setDay(d); setSlot(null); }}><small>{weekdayShort(d)}</small><b>{dayNum(d)}</b></button>)}
          </div>
          <h4>{longDate(day)}</h4>
          {slots.loading ? <Loading rows={1} /> : (slots.data ?? []).length === 0 ? (
            <Empty icon="calendar" title="No times on this day">Try another day. Clinics are closed on Sundays.</Empty>
          ) : (
            <div className="p-slots">
              {(slots.data ?? []).map((s) => (
                <button key={s.slot_id} disabled={!s.available} className={slot?.slot_id === s.slot_id ? "on" : ""} onClick={() => setSlot(s)}>
                  {hhmm(s.start_time)}{s.available && s.spots_left <= 1 && <small>last spot</small>}
                </button>
              ))}
            </div>
          )}
          <div className="p-confirm" ref={confirmBar}>
            <span className="muted">{slot ? `${service.service_name} · ${branch.branch_name} · ${longDate(day)} at ${hhmm(slot.start_time)}` : "Pick a time to continue."}</span>
            <button className="primary" disabled={!slot || busy} onClick={confirm}>{busy ? "Please wait…" : moving ? "Move visit" : "Confirm booking"}</button>
            {moving && <button onClick={() => navigate("/visits")}>Cancel</button>}
          </div>
        </Card></div>
      )}
    </>
  );
}
