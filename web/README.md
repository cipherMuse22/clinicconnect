# ClinicConnect staff dashboard (React + TypeScript + Vite)

One web app for all staff. The menu shows only what your role may use (the API enforces the same rules).

| Role | Sees |
|---|---|
| Receptionist | Queue (desk check-in, clinic QR, skip), Schedule (book / cancel for patients) |
| Nurse | Queue (call next, start visit, complete), Schedule (view), Inventory (view) |
| Clinic manager | Queue, Schedule, Inventory (view), Reports, Branches (hours, services, time slots for their branches) |
| Inventory manager | Inventory (receive, use, correct, add items) |
| System admin | Everything, plus Staff, Services, Branches (create, hours, services, time slots) and the Audit log |

## Run

The backend must be running (`uvicorn app.main:app --reload` in `backend/`). Then, in PowerShell:

```powershell
cd web
npm install
npm run dev
```

Open http://localhost:5173. Sign in with a staff account (the seeded admin is
`admin@clinicconnect.example.com`). Create other staff in http://localhost:8000/docs with `POST /admin/staff`.

If the API is not on `localhost:8000`, copy `.env.example` to `.env.local` and change `VITE_API_URL`.
`npm run build` type-checks and builds for production.

## Layout

```
src/api.ts       fetch wrapper, error text, and the types that mirror the API
src/auth.tsx     login, current staff, allowed branches, role checks
src/ui.tsx       useAsync (load / refresh / poll), Modal, Card, Badge
src/App.tsx      menu items and which roles may open them
src/pages/       Queue, Schedule, Inventory, Reports, Branches, Services, Staff, Audit, Login
```

The queue refreshes every 10 seconds. Sessions renew themselves in the background, and the login page has a forgot-password flow (the code is printed in the API console while email is simulated). The login token lives in sessionStorage, so it clears when the tab closes.

## Look and feel

Palette: deep navy sidebar and structure, soft-white surfaces, muted teal for actions and focus, cool neutral page background. Light theme by default with a dark theme toggle (stored as `cc_theme`).

Design tokens (colours, radii 6/10, spacing, shadows) are CSS variables at the top of `src/styles.css`; change them there and every page follows. Shared pieces live in `src/ui.tsx` (`Card`, `Modal`, `Badge`, `StatCard`, `Empty`, `Loading` skeleton, `ErrorBox`). Below 900px the sidebar becomes a slide-in menu, and tables with headers turn into stacked rows on phones.

The public waiting-room board is at `/display/<branchId>` (no login, polls every 4 seconds, ticket numbers only).

## Sign-in page and photo

The sign-in page is a floating card with a photo panel (`web/public/login-hero.jpg`) under a navy tint. Replace that file with your own photo or one you have a licence for. If you keep the current stock photo, check its licence and credit the photographer or site if it requires it.

## Interaction

Buttons lift slightly on hover, stat tiles raise with a teal border, table rows get a teal marker, and sidebar icons nudge. Hover effects are switched off on touch screens, and all motion is disabled for people who ask their system for reduced motion.
