/** A 13-digit number is checked as a South African ID: real date, citizenship digit, check digit, and it must match the date of birth.
 *  Anything else is accepted as a passport number. The server repeats the same check. */
export function idProblem(idRaw: string, dob: string): string | null {
  const id = idRaw.trim();
  if (!id) return "Enter your ID or passport number.";
  if (id.length < 6) return "Enter your 13-digit ID or passport number.";
  if (!/^\d{13}$/.test(id)) return /^[A-Za-z0-9]{6,20}$/.test(id) ? null : "Use letters and digits only.";
  const yy = Number(id.slice(0, 2));
  const mm = Number(id.slice(2, 4));
  const dd = Number(id.slice(4, 6));
  const d = new Date(2000 + yy, mm - 1, dd);
  if (d.getMonth() !== mm - 1 || d.getDate() !== dd) return "This ID has an impossible date in it.";
  if (id[10] !== "0" && id[10] !== "1") return "This is not a valid ID number.";
  let sum = 0;
  for (let i = 0; i < 13; i++) {
    let digit = Number(id[12 - i]);
    if (i % 2 === 1) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
  }
  if (sum % 10 !== 0) return "This ID number is not valid. Check the digits.";
  if (dob) {
    const [y, m, day] = dob.split("-").map(Number);
    if (y! % 100 !== yy || m !== mm || day !== dd) return "The date of birth does not match the ID number.";
  }
  return null;
}
