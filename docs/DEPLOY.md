# Deploying ClinicConnect (free tier)

API, database and website all on **Render** (a Vercel option also works via web/vercel.json). Demo only: free tiers sleep when idle, so the first request after a quiet spell takes ~30-60 seconds.

## 1. API and database (Render)
1. Push the repo to GitHub.
2. Render dashboard → **New → Blueprint** → pick the repo. It reads `render.yaml` and creates `clinicconnect-api` and `clinicconnect-db`.
3. When asked for the values marked "you enter":
   - `SEED_ADMIN_PASSWORD`: a strong password of your own (this is the first system admin's password).
   - `CORS_ORIGINS`: for now `["http://localhost:5173"]`. You will change it in step 3.
4. Wait for the deploy. Open `https://<your-api>.onrender.com/health`: it should say ok. API docs: `/docs`.
   Each start runs migrations and the (repeat-safe) seed: roles, branches, services, first admin.

## 2. Website (Vercel)
1. Vercel → **Add New → Project** → import the repo.
2. **Root Directory:** `web`. Framework: Vite (auto-detected; `vercel.json` handles page refreshes).
3. **Environment Variable:** `VITE_API_URL` = `https://<your-api>.onrender.com/api/v1`
4. Deploy. Note your site address, e.g. `https://clinicconnect.vercel.app`.

## 3. Let the site talk to the API
Render → `clinicconnect-api` → Environment → set
`CORS_ORIGINS` = `["https://clinicconnect.vercel.app"]` (your real address, JSON list, no trailing slash) → Save (it redeploys).

## 4. Optional demo data
Render → `clinicconnect-api` → **Shell** (may need a paid plan) or run locally against the hosted DB:
```
python -m scripts.demo
```
Without it the site works but queues and history are empty.

## 5. Mobile app against the hosted API
```
flutter run -d chrome --dart-define=API_BASE_URL=https://<your-api>.onrender.com/api/v1
```
(Add the Flutter web origin to CORS if you host it.)

## Checklist
- Never commit `.env`. Use a long random `SECRET_KEY` (Render generates one).
- The free Postgres on Render expires after a period (currently ~30 days): re-create it or upgrade if you keep the demo online.
- Fictional data only: no real patient information.

## Patients and staff share one website
There is a single sign-in page. Staff accounts go to the dashboard; patients (who create their own account with "Create account") go to the patient pages: book, visits, check-in and queue ticket, clinics, alerts, membership card. The Flutter app in `mobile/` is optional and is not deployed.

## Real email (password-reset codes) and SMS
Until keys are set, emails and SMS are simulated: the text is written to the API log (Render → clinicconnect-api → Logs), which is where a reset code appears.
- **Email:** create a free account at resend.com, make an API key, then in Render → clinicconnect-api → Environment add `RESEND_API_KEY` and `EMAIL_FROM` (e.g. `ClinicConnect <onboarding@resend.dev>`). Without a verified domain, Resend only delivers to the email address you signed up with.
- **SMS:** Twilio. Add `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM_NUMBER` and set `NOTIFICATION_CHANNELS` to `["in_app","sms"]`. Trial accounts only message numbers you have verified.
