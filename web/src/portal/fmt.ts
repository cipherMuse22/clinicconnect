export const longDate = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString("en-ZA", { weekday: "long", day: "numeric", month: "long" });
export const shortDay = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString("en-ZA", { weekday: "short", day: "numeric", month: "short" });
export const hhmm = (t: string) => t.slice(0, 5);
export const addDays = (iso: string, n: number) => {
  const d = new Date(`${iso}T12:00:00`);
  d.setDate(d.getDate() + n);
  return d.toLocaleDateString("en-CA");
};
export const STATUS_TEXT: Record<string, string> = {
  booked: "Booked", checked_in: "Checked in", in_progress: "In progress", completed: "Completed", cancelled: "Cancelled", no_show: "Missed",
  waiting: "Waiting", called: "Your turn", in_service: "With the nurse", done: "Done",
};
export const weekdayShort = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString("en-ZA", { weekday: "short" });
export const dayNum = (iso: string) => new Date(`${iso}T12:00:00`).getDate();
