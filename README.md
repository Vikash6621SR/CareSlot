# CareSlot — Clinic Appointment Booking & Reminder Platform

[![CareSlot CI](https://github.com/Vikash6621SR/CareSlot/actions/workflows/ci.yml/badge.svg)](https://github.com/Vikash6621SR/CareSlot/actions/workflows/ci.yml)

Full-stack clinic appointment booking platform built with **Spring Boot 3.3.5 (Java 21)**, **MySQL 8**, **Flyway (V1–V7)**, **ShedLock 5.16**, **Razorpay**, and **React 18 (Vite)**.

Designed as a **zero-seed, multi-portal** application with separate entry points for **Patients**, **Doctors**, and **Admins**, hardened for real-world security and compliance workflows.

---

## Architecture — 3 Isolated Portals

Each role runs as its own standalone Vite entry point with an isolated `httpOnly` authentication cookie selected via the `X-Portal` header, so you can stay signed into all three portals simultaneously in separate tabs without exposing JWTs in `localStorage`:

| Portal | Entry URL (dev) | Auth Cookie | Capabilities |
| --- | --- | --- | --- |
| **Landing Page** | `/` (`index.html`) | — | Role launcher, How It Works, Portals overview & concept Download preview |
| **Patient Portal** | `/patient.html` | `cs_patient_auth` | Registration with DPDP consent & Privacy Policy modal, 4-step booking flow, Razorpay checkout, printable GST invoice, `.ics` calendar export, reschedule/cancel policy, in-app notifications |
| **Doctor Portal** | `/doctor.html` | `cs_doctor_auth` | Dedicated Staff ID login (`DOC-1001`, …) blocking patient accounts, table & **weekly calendar** appointment views, confirm paid requests or decline & refund, encrypted clinical notes, weekly hours/breaks/time off, earnings & payout settings |
| **Admin Console** | `/admin.html` | `cs_admin_auth` | Single admin sign-in → Clinic Gate to create/open clinic branches (`CLN-1001`, …), services catalog with doctor assignment dropdown, onboard doctors & manage passwords, patients CRM, reminders queue, immutable **Audit Logs** viewer, clinic settings |

---

## Key Features

### Scheduling & Concurrency
- **Dynamic Slot Generation:** Combines weekly working hours, subtracts breaks, UTC time-off ranges, and overlapping confirmed/pending bookings, displaying slots in the user's IANA timezone (`Asia/Kolkata` default).
- **Double-Booking Prevention:** Acquires a pessimistic row lock (`SELECT ... FROM providers WHERE id = ? FOR UPDATE`) inside `@Transactional` before overlap checks, backed by a MySQL generated-column unique constraint (`uk_provider_active_start`).
- **UTC Everywhere:** All timestamps are persisted in UTC (`DATETIME(6)`) and converted to the user's timezone strictly for day boundaries and UI display.
- **Idempotent Scheduled Reminders (24h & 1h):** `@Scheduled` job runs every minute under **ShedLock** (`shedlock` table) so multi-instance deployments never duplicate emails. Tracks `attempts`, `max_attempts`, `sent_at`, and `last_error`, and creates in-app patient notifications on dispatch.

### Payments (Razorpay)
- **Order & Verification Flow:** Books slots as `PENDING_PAYMENT` under lock while the patient completes payment.
- **Real Refunds on Decline:** `declineAndRefund` calls the Razorpay Refund API (`payment.refund`) when a captured `pay_*` payment is declined and persists `gateway_refund_id`.
- **HMAC-Verified Webhook:** `POST /api/payments/webhook` validates `X-Razorpay-Signature` with `Utils.verifyWebhookSignature` and handles `payment.captured`.
- **Printable GST Receipt:** Patient checkout displays a CGST/SGST breakdown and print/PDF receipt layout.

### Security & Compliance (DPDP)
- **Portal-Isolated `httpOnly` Cookies:** JWTs are sent in `HttpOnly`, `SameSite=Lax` cookies (`Secure` toggleable via `APP_COOKIE_SECURE=true` in HTTPS production); `POST /api/auth/logout` clears the active portal cookie.
- **Rate Limiting & Lockout:** Sliding-window rate limiter on `/api/auth/register`, `/api/auth/login`, and `/api/auth/doctor-login` returns HTTP `429` with `Retry-After: 300` after 5 failed attempts.
- **Stronger Auth Defaults:** Minimum 8-character passwords on registration, first-admin setup, and password changes; synchronized first-admin initialization; generic registration error messages.
- **AES-256-GCM Encryption at Rest:** Transparent JPA converter (`EncryptedStringConverter`) encrypts `bookings.clinical_notes` with prefix `ENC:v1:` when `APP_ENCRYPTION_KEY` is configured.
- **Immutable Audit Logs:** Tracks sensitive booking, payment, refund, and clinical-note actions in `audit_logs`, viewable by admins at `/admin.html#/audit-logs`.
- **Zero Pre-Loaded Data:** No sample clinics, doctors, services, or patients are seeded on startup.

---

## Project Structure

```text
appointment-booking-system/
├── .github/
│   ├── dependabot.yml           # Automated dependency updates
│   └── workflows/ci.yml         # Backend (mvn test) & Frontend (npm ci && build) CI
├── backend/                     # Spring Boot 3.3.5 + Java 21 + MySQL 8 + Flyway + ShedLock
│   ├── src/main/java/com/careslot/booking/
│   │   ├── config/              # CORS, EncryptionConfig, OpenAPI, ShedLock, TimeConfig, DemoDataInitializer
│   │   ├── controller/          # Auth, Catalog, Availability, Booking, Payment, Clinic, Notification, Admin
│   │   ├── dto/                 # Java record request/response DTOs
│   │   ├── entity/              # JPA entities (incl. AuditLog, Notification, Clinic, Payment)
│   │   ├── exception/           # GlobalExceptionHandler (incl. 429 rate-limit handling)
│   │   ├── repository/          # Spring Data JPA repositories (incl. FOR UPDATE lock)
│   │   ├── security/            # JWT filter (cookie/bearer), AuthRateLimiter, EncryptedStringConverter, SecurityConfig
│   │   └── service/             # Booking, Payment, RazorpayGateway, SlotGeneration, ReminderScheduler, Audit, Notification
│   ├── src/main/resources/
│   │   ├── application.yml      # Production MySQL 8 + Flyway profile (env-var driven)
│   │   ├── application-local.yml# Zero-setup H2 (MySQL mode) preview profile
│   │   ├── schema-local.sql     # ShedLock table for H2 local preview
│   │   └── db/migration/        # Flyway migrations V1__init_schema.sql .. V7__production_hardening.sql
│   ├── src/test/                # JUnit 5, Mockito, MockMvc & Testcontainers (MySQL) tests
│   ├── Dockerfile
│   └── railway.toml
├── database/
│   └── careslot_mysql_setup.sql # Standalone MySQL setup script (synced through V7)
├── docs/
│   ├── PROJECT_REPORT_OUTLINE.md
│   └── api-collection.http
├── frontend/                    # React 18 + Vite multi-page app
│   ├── index.html               # Landing page
│   ├── patient.html             # Patient portal
│   ├── doctor.html              # Doctor portal
│   ├── admin.html               # Admin console
│   ├── src/entries/             # Separate bundles for patient, doctor, admin
│   ├── src/pages/               # Landing, PortalLoginPage, patient/, doctor/, admin/
│   ├── src/components/          # PasswordInput, PortalShell
│   ├── src/context/             # AuthContext (no JWT in localStorage)
│   ├── src/api/                 # Axios client (withCredentials + X-Portal)
│   └── src/utils/               # Date, currency & RFC 5545 .ics export
├── docker-compose.yml           # MySQL 8 + Mailpit + Backend + Frontend
├── start-mysql-backend.ps1      # Helper script to start backend against local MySQL
└── .env.example
```

---

## Screenshots

Add screenshots to `docs/screenshots/` and link them here:

| Landing Page | Patient Booking & Invoice |
| --- | --- |
| *Add `docs/screenshots/landing.png`* | *Add `docs/screenshots/patient-payment.png`* |

| Doctor Weekly Calendar | Admin Console & Audit Logs |
| --- | --- |
| *Add `docs/screenshots/doctor-calendar.png`* | *Add `docs/screenshots/admin-audit-logs.png`* |

---

## Environment Variables

Copy `.env.example` to `.env` and fill in real values. **Never commit `.env`.**

| Variable | Required | Purpose |
| --- | --- | --- |
| `DB_PASSWORD` | Production | MySQL database password |
| `JWT_SECRET` | Yes | Base64 32-byte signing key (`openssl rand -base64 32`) |
| `JWT_EXPIRATION_MS` | No | Token lifetime in ms (default `28800000` / 8h) |
| `RAZORPAY_KEY_ID` | Yes | Razorpay API key (`rzp_test_...` for dev) |
| `RAZORPAY_KEY_SECRET` | Yes | Razorpay API secret |
| `RAZORPAY_WEBHOOK_SECRET` | For webhooks | Secret used to verify `X-Razorpay-Signature` |
| `APP_ENCRYPTION_KEY` | Recommended | Base64 32-byte AES-256-GCM key for `clinical_notes` |
| `APP_COOKIE_SECURE` | Production | Set `true` behind HTTPS so auth cookies are Secure-only |
| `BOOTSTRAP_ADMIN_EMAIL` | Optional | Initial admin email (leave blank once created) |
| `BOOTSTRAP_ADMIN_PASSWORD` | Optional | Initial admin password (leave blank once created) |
| `CORS_ALLOWED_ORIGINS` | No | Comma-separated frontend origins |
| `MAIL_HOST` / `MAIL_PORT` / `MAIL_FROM` | Optional | SMTP settings (logs previews if `MAIL_HOST` is blank) |
| `SWAGGER_ENABLED` | No | Set `false` in production |
| `VITE_API_BASE_URL` | Frontend | Backend API base URL (default `http://localhost:8080/api`) |

---

## Getting Started

### Option 1: Docker Compose (MySQL 8 + Mailpit + Backend + Frontend)
```bash
cp .env.example .env
# Edit .env with your secrets
docker compose up --build
```
- **Frontend:** `http://localhost:3000`
- **Backend API:** `http://localhost:8080/api`
- **Swagger UI:** `http://localhost:8080/swagger-ui.html`
- **Mailpit Inbox:** `http://localhost:8025`

### Option 2: Zero-Setup Local Preview (H2 in MySQL Mode)
In `backend/` (PowerShell):
```powershell
$jwtBytes = New-Object byte[] 32; [System.Security.Cryptography.RandomNumberGenerator]::Fill($jwtBytes)
$encBytes = New-Object byte[] 32; [System.Security.Cryptography.RandomNumberGenerator]::Fill($encBytes)
$env:JWT_SECRET = [Convert]::ToBase64String($jwtBytes)
$env:APP_ENCRYPTION_KEY = [Convert]::ToBase64String($encBytes)
$env:RAZORPAY_KEY_ID = "rzp_test_local"
$env:RAZORPAY_KEY_SECRET = "replace_me"
$env:DB_PASSWORD = ""
$env:BOOTSTRAP_ADMIN_EMAIL = "admin@yourclinic.com"
$env:BOOTSTRAP_ADMIN_PASSWORD = "ChangeThisStrongPass1"
mvn spring-boot:run "-Dspring-boot.run.profiles=local"
```
In `frontend/`:
```bash
npm install
npm run dev
```
Open `http://localhost:5173/` (landing), `http://localhost:5173/patient.html`, `http://localhost:5173/doctor.html`, or `http://localhost:5173/admin.html`.

### Option 3: Local MySQL 8
1. Run [database/careslot_mysql_setup.sql](database/careslot_mysql_setup.sql) in MySQL 8 to initialize `careslot_db` (or let Flyway run migrations automatically).
2. Set `DB_PASSWORD`, `JWT_SECRET`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` (and optionally `APP_ENCRYPTION_KEY`, `RAZORPAY_WEBHOOK_SECRET`).
3. Run `./start-mysql-backend.ps1`.

---

## Testing & CI/CD

```bash
cd backend && mvn -B test
cd ../frontend && npm ci && npm run build
```

- **Unit & security tests:** `AuthRateLimiterTest`, `EncryptedStringConverterTest`, `PayoutSecurityTest`, `BookingServiceTest`, `ReminderSchedulerServiceTest`, `SlotGenerationServiceTest` (8 tests passing).
- **Concurrency integration test:** `BookingConcurrencyIntegrationTest` uses **Testcontainers (MySQL 8.4)** to fire concurrent requests for the same slot (automatically skipped when Docker is not running).
- **GitHub Actions CI:** [.github/workflows/ci.yml](.github/workflows/ci.yml) runs backend tests and the frontend production build on pushes and PRs to `main` / `master`.

---

## Deploying with Vercel (Frontend) + Render (Backend)

CareSlot is pre-configured so Vercel proxies `/api/*` straight to Render via [frontend/vercel.json](frontend/vercel.json), keeping portal-isolated `httpOnly` auth cookies **same-origin** (works reliably across Chrome, Safari, Edge, and Brave).

> **Database note:** Render does not offer managed MySQL (only PostgreSQL). Connect Render's `DB_URL`, `DB_USERNAME`, and `DB_PASSWORD` to a managed MySQL 8 database (for example **Aiven MySQL Free Tier**, **TiDB Cloud Serverless**, or **Railway MySQL**).

### 1. Deploy Backend on Render
1. In [Render](https://dashboard.render.com/), click **New + → Blueprint** and select this GitHub repo (reads [render.yaml](render.yaml)).
2. Set the required environment variables (generate `JWT_SECRET` and `APP_ENCRYPTION_KEY` with `openssl rand -base64 32`):
   - `DB_URL` — e.g. `jdbc:mysql://HOST:PORT/careslot_db?sslMode=REQUIRED&serverTimezone=UTC`
   - `DB_USERNAME`, `DB_PASSWORD`
   - `JWT_SECRET`, `APP_ENCRYPTION_KEY`
   - `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`
   - `CORS_ALLOWED_ORIGINS` — set to your Vercel URL once deployed (e.g. `https://care-slot.vercel.app`)
   - Optional: `BOOTSTRAP_ADMIN_EMAIL`, `BOOTSTRAP_ADMIN_PASSWORD` (clear after first login), `MAIL_*`
3. Wait for `/actuator/health` to turn green and copy your Render service URL (e.g. `https://careslot-backend.onrender.com`).

### 2. Deploy Frontend on Vercel
1. If your Render URL differs from `https://careslot-backend.onrender.com`, update `destination` in [frontend/vercel.json](frontend/vercel.json).
2. In [Vercel](https://vercel.com/new), import `Vikash6621SR/CareSlot`:
   - **Root Directory:** `frontend`
   - **Framework Preset:** `Vite`
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
   - Leave `VITE_API_BASE_URL` unset (or set to `/api`) so requests go through Vercel's rewrite proxy.
3. Click **Deploy**, then copy your Vercel URL into `CORS_ALLOWED_ORIGINS` on Render and trigger a redeploy.
4. *(Razorpay webhooks)* Point your Razorpay Dashboard webhook URL directly to `https://<your-render-url>/api/payments/webhook` for event `payment.captured`.

*(Alternative: see below if you prefer deploying both services on Railway.)*

## Deploying to Railway

1. Create a Railway project and add a **MySQL** plugin.
2. Deploy `/backend` (`backend/Dockerfile` & `backend/railway.toml`) with required environment variables (`DB_*`, `JWT_SECRET`, `APP_ENCRYPTION_KEY`, `APP_COOKIE_SECURE=true`, `RAZORPAY_*`, `CORS_ALLOWED_ORIGINS`, `MAIL_*`, `SWAGGER_ENABLED=false`).
3. Deploy `/frontend` (`frontend/Dockerfile`) with build arg `VITE_API_BASE_URL=https://<your-backend>.up.railway.app/api`.

---

## Roadmap

- Full per-clinic row-level `clinic_id` isolation across `services`, `providers`, `bookings`, and `payments`.
- Password reset and email verification endpoints.
- Live SMS / WhatsApp reminder provider integration (currently a logged hook in `NotificationService`).
- Account deletion / data retention policy UI.
- Playwright end-to-end tests and broader controller/security coverage.
