# Demo walkthrough (about 5 minutes)

Start the API, the dashboard (`npm run dev` in `web/`) and the patient app. Run `python -m scripts.demo` first.

1. **Patient books.** In the app sign in (or register), tap *Book a visit*, pick a branch, service and slot.
2. **Reception checks in.** Dashboard, sign in as `reception@clinicconnect.example.com` (DemoPass123!). On *Queue*, check the patient in. The patient app shows a ticket such as A-007.
3. **Board.** Click *Open queue screen* in the sidebar. The ticket appears in "Next in line" without any personal details.
4. **Nurse calls.** Sign in as `nurse@...`, press *Call next*. The board shows the number as *Now serving*; the patient app turns orange: "It is your turn".
5. **Complete.** Mark the visit complete.
6. **Manager.** Sign in as `manager@...`: *Reports* (volume, no-shows, service mix, branch comparison) and *Audit* (who did what).
7. **Inventory.** Sign in as `inventory@...`: low-stock items created by the demo script.

Toggle dark/light with the sun/moon button in the top bar.
