/** "Dr Mercy", "Nurse Mpho": staff are greeted by their job, patients (who have their own pages) by first name. */
const TITLE: [string, string][] = [
  ["doctor", "Dr"], ["nurse", "Nurse"], ["clinic_manager", "Manager"], ["receptionist", "Receptionist"], ["inventory_manager", "Stock controller"],
];
export function greetingName(roles: string[] | undefined, first: string | undefined): string {
  const t = TITLE.find(([r]) => roles?.includes(r))?.[1];
  return [t, first].filter(Boolean).join(" ");
}
