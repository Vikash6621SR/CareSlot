# CareSlot — Appointment Booking System with Scheduled Reminders

> **MCA Final Year Project** — Full-stack clinic appointment booking platform built with **Spring Boot 3 (Java 21)**, **MySQL 8**, **Flyway**, **ShedLock**, **JavaMailSender**, and **React 18 (Vite)**.

---

## Key Features

- **Role-Based Access Control (JWT + BCrypt)**
  - **Admin (Clinic Owner):** Manage services (CRUD), staff/providers, clinic settings (timezone, cancellation cutoff, slot interval), view all bookings, inspect & manually trigger the reminder scheduler queue.
  - **Provider (Staff):** View assigned appointments, mark visits `COMPLETED` / `NO_SHOW`, configure weekly **working hours & breaks**, and add/remove **time off**.
  - **Customer:** Register/login, browse services & providers, complete the **4-step booking flow** (`Service → Provider → Date & Slot → Confirm`), reschedule & cancel (enforcing the configurable cutoff policy, default **2 hours**).
- **Dynamic Slot Generation:** Combines weekly working rules, subtracts breaks, subtracts UTC time-off ranges, subtracts confirmed bookings, and formats slots in the user's selected timezone (`Asia/Kolkata` by default).
- **Concurrency & Double-Booking Prevention:** Uses a pessimistic row lock (`SELECT ... FROM providers WHERE id = ? FOR UPDATE`) inside `@Transactional` before overlap checks, backed by a MySQL generated-column unique constraint (`uk_provider_active_start`) as a safety net.
- **Idempotent Scheduled Reminders (24h & 1h):** Runs every 60 seconds via `@Scheduled`, protected across multiple instances by **ShedLock** (`shedlock` table). Tracks `attempts`, `max_attempts`, `sent_at`, and `last_error` so failures retry safely and already-sent reminders are never duplicated.
- **UTC Everywhere:** All DB columns store UTC (`DATETIME(6)`), the JVM timezone is forced to `UTC`, and conversion to `Asia/Kolkata` (or any chosen IANA zone) happens strictly for day boundaries and UI display.

---

## Project Structure

```text
appointment-booking-system/
├── backend/                     # Spring Boot 3.3 + Java 21 + MySQL + Flyway + ShedLock
│   ├── src/main/java/com/careslot/booking/
│   │   ├── config/              # CORS, OpenAPI, ShedLock, TimeConfig, DemoDataInitializer
│   │   ├── controller/          # Auth, Catalog, Availability, Booking, Admin REST controllers
│   │   ├── dto/                 # Java record request/response DTOs
│   │   ├── entity/              # JPA entities & enums
│   │   ├── exception/           # GlobalExceptionHandler & custom exceptions
│   │   ├── repository/          # Spring Data JPA repos (incl. FOR UPDATE lock query)
│   │   ├── security/            # JWT provider, filter, SecurityConfig
│   │   └── service/             # SlotGeneration, Booking, ReminderScheduler, Email, etc.
│   ├── src/main/resources/
│   │   ├── application.yml
│   │   └── db/migration/V1__init_schema.sql
│   ├── src/test/                # JUnit 5, Mockito & Testcontainers (MySQL) tests
│   ├── Dockerfile
│   └── railway.toml
├── frontend/                    # React 18 + Vite + React Router + Axios
│   ├── src/pages/               # BookingPage, AuthPage, MyBookings, ProviderDashboard, AdminDashboard
│   ├── src/components/          # Navbar
│   ├── src/context/             # AuthContext
│   ├── src/api/                 # Axios client with JWT interceptor
│   ├── src/utils/               # Timezone & currency formatters
│   ├── Dockerfile
│   └── nginx.conf
├── docs/
│   ├── PROJECT_REPORT_OUTLINE.md  # MCA report content, ER & Sequence diagrams, Viva Q&A
│   └── api-collection.http        # Sample REST API calls
├── docker-compose.yml           # MySQL 8 + Mailpit + Backend + Frontend
└── .env.example
```

---

## Quick Start (Recommended: Docker Compose)

Runs **MySQL 8**, **Mailpit** (local email inbox UI to see real reminder emails!), **Spring Boot backend**, and **React frontend**:

```bash
docker compose up --build
```

- **Frontend App:** http://localhost:3000
- **Backend API:** http://localhost:8080/api
- **Swagger UI (API Docs):** http://localhost:8080/swagger-ui.html
- **Mailpit Email Inbox:** http://localhost:8025 *(inspect confirmation & reminder emails here!)*

---

## Demo Accounts (Seeded Automatically)

Password for all demo accounts: **`Password@123`**

| Role | Email | Notes |
| --- | --- | --- |
| **Admin** | `admin@careslot.in` | Full dashboard, reminders queue, settings |
| **Provider** | `priya@careslot.in` | Dr. Priya Sharma (General Physician) |
| **Provider** | `arjun@careslot.in` | Dr. Arjun Mehta (Dentist) |
| **Provider** | `kavya@careslot.in` | Dr. Kavya Nair (Dermatologist) |
| **Customer** | `rahul@example.com` | Pre-seeded with 2 upcoming appointments |

*(Tip: The login screen includes one-click demo login buttons for easy presentation during a viva!)*

---

## Running Locally (Without Docker for App)

### 1. Backend
Start MySQL 8 locally (or `docker compose up mysql mailpit`), then from `backend/`:
```bash
mvn spring-boot:run
```
> If `MAIL_HOST` is blank, `EmailService` automatically logs email previews to the console so you can test reminders without SMTP credentials.

### 2. Frontend
From `frontend/`:
```bash
npm install
npm run dev
```
Open http://localhost:5173 (Vite proxies `/api` to `http://localhost:8080`).

---

## Running Tests

```bash
cd backend
mvn test
```
- **Unit tests** (`SlotGenerationServiceTest`, `BookingServiceTest`, `ReminderSchedulerServiceTest`) use JUnit 5 + Mockito.
- **Integration test** (`BookingConcurrencyIntegrationTest`) uses **Testcontainers (MySQL 8.4)** to fire 6 concurrent threads booking the same slot and asserts **exactly 1 succeeds** and **5 fail** (automatically skipped if Docker isn't running).

---

## Deploying to Railway

1. Push this repo to GitHub.
2. Create a new Railway project and add a **MySQL** plugin.
3. Add the **Backend** service pointing to `/backend` (uses `backend/Dockerfile` & `railway.toml`):
   - Set env vars: `DB_URL`, `DB_USERNAME`, `DB_PASSWORD`, `JWT_SECRET`, `CORS_ALLOWED_ORIGINS`, `MAIL_HOST` (e.g. Brevo `smtp-relay.brevo.com`), `MAIL_PORT=587`, `MAIL_USERNAME`, `MAIL_PASSWORD`, `MAIL_SMTP_AUTH=true`, `MAIL_SMTP_STARTTLS=true`, `MAIL_FROM`.
4. Add the **Frontend** service pointing to `/frontend` (uses `frontend/Dockerfile`):
   - Set build arg `VITE_API_BASE_URL=https://<your-backend>.up.railway.app/api`.

---

## Optional Future Enhancements

- **Razorpay Deposit Payment:** Add `payment_status` and `razorpay_order_id` to `bookings`, create order on booking checkout, and verify webhook signature before marking `CONFIRMED`.
- **Google Calendar Sync:** Store OAuth refresh tokens per provider and push confirmed/rescheduled/cancelled events via the Google Calendar API.
