# ClinicConnect

A multi-branch private clinic system (fictional provider): patients book and check in from a phone, reception and nurses run a live queue, managers see reports. Portfolio project.

> **Fictional project.** ClinicConnect is not a real clinic. All people, clinics, bookings and stock are made up. No real patient data is collected, stored or processed, and privacy and data-protection compliance (for example POPIA) has not been implemented. Notifications are simulated, there is no real SMS or email delivery, and there are no payments. Do not enter real personal or medical information.

### Image credits

Photos are free stock from [Pexels](https://www.pexels.com) (Pexels licence: free to use, attribution not required but given here). People shown are stock-photo models, not clinic staff.

| Used for | Photo | Photographer |
|---|---|---|
| Home hero (doctor with X-ray) | `pexels-cottonbro-7579828.jpg` | cottonbro studio |
| Sign-in image, web and app (scrubs and stethoscope) | `pexels-karola-g-5206954.jpg` | Karola G |
| "Exam room" service card | `pexels-zandatsu-16571735.jpg` | zandatsu |
| "Minor procedures" card (white procedure room) | Pexels photo, file name to be added | photographer to be added |
| "Imaging & results" card (scan review) | Pexels photo, file name to be added | photographer to be added |
| "Chronic care" card (theatre equipment) | Pexels photo, file name to be added | photographer to be added |
| Home hero background (blurred reception area) | Pexels photo, file name to be added | photographer to be added |

The caduceus mark is an original illustration made for this project. Fill in the missing file names and photographers above from your Pexels downloads (the file name is shown in the browser's download list, for example `pexels-name-1234567.jpg`).

## Screenshots

| Public homepage | Staff login |
|---|---|
| ![Home](docs/screenshots/home.jpg) | ![Login](docs/screenshots/login.jpg) |

| Queue (nurse view) | Reports |
|---|---|
| ![Queue](docs/screenshots/queue-nurse.png) | ![Reports](docs/screenshots/reports.png) |

| Waiting-room board (public) | On a phone |
|---|---|
| ![Board](docs/screenshots/board.png) | <img src="docs/screenshots/queue-phone.png" width="260" alt="Queue on a phone"> |

## Features

- Patient accounts with POPIA consent, booking by branch, service and slot (capacity enforced atomically).
- QR / code check-in, live queue number, estimated wait.
- Public waiting-room board at `/display/<branchId>` showing ticket numbers only (no personal data).
- Role-based access (receptionist, nurse, clinic manager, inventory manager, system admin) with branch scoping.
- Inventory with stock movements and low-stock alerts; reports and an audit log.
- Security: Argon2 hashing, 15-minute access tokens, rotating refresh tokens with reuse detection, password reset codes, rate limiting, CORS.
- Reminders and notifications (simulated email printed to the API console).

## Run it

Needs Git, Docker Desktop, Python 3.12+, Node 20+, optionally Flutter 3.27+.

```bash
docker compose up -d
cd backend
python -m venv .venv && .venv\Scripts\activate     # Mac/Linux: source .venv/bin/activate
pip install -r requirements.txt
copy .env.example .env                              # Mac/Linux: cp
alembic upgrade head
python -m scripts.seed          # roles, branch, first admin
python -m scripts.demo          # demo staff, patients, 90 days of history, a live queue
uvicorn app.main:app --reload
```

API docs: http://localhost:8000/docs. Dashboard: `cd web && npm install && npm run dev` (http://localhost:5173). Patient app: see `mobile/README.md`.
Tests: `cd backend && pytest`.

## Demo logins

All demo data is fake (`@example.com`).

| Who | Login | Password |
|---|---|---|
| Admin | admin@clinicconnect.example.com | ChangeMe123! |
| Reception / Nurse / Manager / Inventory | reception@, nurse@, manager@, inventory@clinicconnect.example.com | DemoPass123! |

Walkthrough: [docs/DEMO.md](docs/DEMO.md).

## Design decisions

- Guarded SQL UPDATEs (slot capacity, queue counter, stock) instead of read-then-write, so concurrent requests cannot oversell; covered by real-Postgres tests.
- Refresh tokens are opaque and stored as SHA-256 hashes; reusing a rotated token revokes the whole family.
- The in-memory rate limiter is per-process. With several servers, move it to Redis.
- The public board returns ticket numbers and status only.
