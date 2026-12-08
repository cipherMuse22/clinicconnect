import { shortTime, StaffAppointment, todayIso } from "../api";
import { Icon } from "../icons";
import { Card, Empty } from "../ui";
import { addDays } from "../portal/fmt";

export type CalMode = "day" | "week" | "month";

const iso = (d: Date) => d.toLocaleDateString("en-CA");
const parse = (s: string) => new Date(`${s}T12:00:00`);
/** Monday of the week that holds this date. */
export const weekStart = (s: string) => {
  const d = parse(s);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return iso(d);
};
/** The first and last day shown for a view: a week is Monday to Sunday, a month is whole Monday-to-Sunday weeks. */
export function rangeFor(mode: CalMode, date: string): [string, string] {
  if (mode === "day") return [date, date];
  if (mode === "week") {
    const a = weekStart(date);
    return [a, addDays(a, 6)];
  }
  const first = date.slice(0, 8) + "01";
  const last = iso(new Date(parse(first).getFullYear(), parse(first).getMonth() + 1, 0, 12));
  return [weekStart(first), addDays(weekStart(last), 6)];
}
export function labelFor(mode: CalMode, date: string): string {
  if (mode === "day") return parse(date).toLocaleDateString("en-ZA", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  if (mode === "month") return parse(date).toLocaleDateString("en-ZA", { month: "long", year: "numeric" });
  const [a, b] = rangeFor("week", date);
  const f = (s: string, y: boolean) => parse(s).toLocaleDateString("en-ZA", { day: "numeric", month: "short", ...(y ? { year: "numeric" } : {}) });
  return `${f(a, false)} to ${f(b, true)}`;
}
export function stepDate(mode: CalMode, date: string, dir: 1 | -1): string {
  if (mode === "day") return addDays(date, dir);
  if (mode === "week") return addDays(date, 7 * dir);
  const d = parse(date.slice(0, 8) + "01");
  d.setMonth(d.getMonth() + dir);
  return iso(d);
}

/** Visits that still count towards a day's workload (cancelled and missed ones do not). */
const counts = (a: StaffAppointment) => a.status !== "cancelled" && a.status !== "no_show";
const STATUS_WORD: Record<string, string> = { booked: "Booked", checked_in: "Checked in", in_progress: "With the clinician", completed: "Done" };

function byDay(rows: StaffAppointment[]) {
  const m = new Map<string, StaffAppointment[]>();
  for (const a of rows) m.set(a.slot_date, [...(m.get(a.slot_date) ?? []), a]);
  return m;
}
const heat = (n: number, max: number) => (n === 0 ? 0 : Math.min(4, Math.ceil((n / Math.max(max, 1)) * 4)));
const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/** Week and month calendars: how many patients are expected each day, so a clinician can plan ahead. */
export default function CalendarView({ mode, date, rows, onPick }: { mode: "week" | "month"; date: string; rows: StaffAppointment[]; onPick: (d: string) => void }) {
  const [from, to] = rangeFor(mode, date);
  const days: string[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) days.push(d);
  const grouped = byDay(rows);
  const n = (d: string) => (grouped.get(d) ?? []).filter(counts).length;
  const max = Math.max(0, ...days.map(n));
  const total = days.filter((d) => mode === "week" || d.slice(0, 7) === date.slice(0, 7)).reduce((s, d) => s + n(d), 0);
  const busiest = days.reduce((best, d) => (n(d) > n(best) ? d : best), days[0]!);
  const today = todayIso();

  const summary = (
    <div className="cal-summary" role="status">
      <div><b>{total}</b><span>{mode === "week" ? "patients this week" : "patients this month"}</span></div>
      <div><b>{max > 0 ? parse(busiest).toLocaleDateString("en-ZA", { weekday: "long", day: "numeric", month: "short" }) : "None"}</b><span>{max > 0 ? `busiest day (${max})` : "nothing booked"}</span></div>
      <div><b>{n(today)}</b><span>expected today</span></div>
    </div>
  );

  if (mode === "week") {
    return (
      <>
        {summary}
        <div className="cal-week">
          {days.map((d) => {
            const list = (grouped.get(d) ?? []).filter(counts);
            const dt = parse(d);
            return (
              <section key={d} className={`cal-day ${d === today ? "today" : ""} ${d < today ? "past" : ""}`} aria-label={dt.toDateString()}>
                <button className="cal-day-head" onClick={() => onPick(d)} title="Open this day">
                  <span className="cal-dow">{dt.toLocaleDateString("en-ZA", { weekday: "short" })}</span>
                  <span className="cal-dnum">{dt.getDate()}</span>
                  <span className={`cal-count h${heat(list.length, max)}`}>{list.length} {list.length === 1 ? "patient" : "patients"}</span>
                </button>
                <div className="cal-bar" aria-hidden="true"><i style={{ width: `${max ? (list.length / max) * 100 : 0}%` }} /></div>
                {list.length === 0 ? <p className="cal-none">No visits</p> : (
                  <ul className="cal-list">
                    {list.map((a) => (
                      <li key={a.appointment_id} className={a.status}>
                        <b>{shortTime(a.start_time)}</b>
                        <span>{a.patient_name}<small>{a.service_name} · {STATUS_WORD[a.status] ?? a.status}</small>
                          <small>Ref {a.appointment_reference}</small></span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            );
          })}
        </div>
      </>
    );
  }

  return (
    <>
      {summary}
      <div className="cal-month" role="grid" aria-label="Month calendar">
        {WEEKDAYS.map((w) => <div key={w} className="cal-mh" role="columnheader">{w}</div>)}
        {days.map((d) => {
          const c = n(d);
          const inMonth = d.slice(0, 7) === date.slice(0, 7);
          return (
            <button key={d} role="gridcell" className={`cal-cell h${heat(c, max)} ${d === today ? "today" : ""} ${inMonth ? "" : "out"}`} onClick={() => onPick(d)} aria-label={`${parse(d).toDateString()}: ${c} patients`}>
              <span className="cal-cnum">{parse(d).getDate()}</span>
              {c > 0 && <span className="cal-pill">{c}<small> {c === 1 ? "patient" : "patients"}</small></span>}
            </button>
          );
        })}
      </div>
      {max === 0 && <Card><Empty icon="calendar" title="Nothing booked this month">Bookings will appear here as patients book.</Empty></Card>}
    </>
  );
}
export const CalIcon = () => <Icon name="calendar" size={16} />;
