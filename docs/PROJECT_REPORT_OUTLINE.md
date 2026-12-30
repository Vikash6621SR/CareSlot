# MCA Project Report Outline — CareSlot Appointment Booking System

Use this document directly while preparing your **MCA Project Synopsis / Final Report / Viva Presentation**.

---

## 1. Abstract
CareSlot is a full-stack web-based appointment booking platform designed for clinics, salons, and tutoring centers. It enables customers to browse services, check real-time availability, and book, reschedule, or cancel appointments while enforcing configurable policy cutoffs. The backend solves three real-world engineering challenges: **UTC timezone correctness**, **concurrent double-booking prevention** via pessimistic database locking (`SELECT ... FOR UPDATE`), and **idempotent distributed email reminders** (24 hours and 1 hour before appointments) using Spring Scheduling, retry tracking, and ShedLock.

## 2. Problem Statement
Small clinics and service businesses often rely on phone calls, paper registers, or spreadsheets, leading to:
1. Double-booked time slots when two staff members or customers book concurrently.
2. Timezone mismatches when timestamps are stored in local server time.
3. Missed appointments (no-shows) due to a lack of automated reminders.
4. Manual handling of cancellations, breaks, and staff leave.

## 3. Objectives
- Provide role-based dashboards for **Admin**, **Provider**, and **Customer**.
- Normalize catalog, availability, booking, and reminder tables in 3NF using MySQL 8 and Flyway migrations.
- Generate dynamic slots strictly in UTC based on service duration, working hours, breaks, leave, and active bookings.
- Guarantee zero double-booking under high concurrency.
- Deliver idempotent automated email reminders 24 hours and 1 hour prior to each appointment.
- Verify behavior with JUnit 5, Mockito, and Testcontainers (MySQL).

## 4. Entity-Relationship (ER) Diagram

```mermaid
erDiagram
    USERS ||--o| PROVIDERS : "is staff"
    USERS ||--o{ BOOKINGS : "books as customer"
    PROVIDERS ||--o{ PROVIDER_SERVICES : offers
    SERVICES ||--o{ PROVIDER_SERVICES : "offered by"
    PROVIDERS ||--o{ AVAILABILITY_RULES : has
    PROVIDERS ||--o{ TIME_OFF : takes
    PROVIDERS ||--o{ BOOKINGS : fulfills
    SERVICES ||--o{ BOOKINGS : "booked for"
    BOOKINGS ||--o{ REMINDERS : schedules

    USERS {
        bigint id PK
        varchar name
        varchar email UK
        varchar password_hash
        varchar role
        varchar timezone
    }
    SERVICES {
        bigint id PK
        varchar name
        int duration_minutes
        decimal price
        boolean active
    }
    PROVIDERS {
        bigint id PK
        bigint user_id FK
        varchar specialty
        boolean active
    }
    AVAILABILITY_RULES {
        bigint id PK
        bigint provider_id FK
        varchar day_of_week
        time start_time
        time end_time
        varchar rule_type
    }
    TIME_OFF {
        bigint id PK
        bigint provider_id FK
        datetime start_at
        datetime end_at
        varchar reason
    }
    BOOKINGS {
        bigint id PK
        bigint provider_id FK
        bigint service_id FK
        bigint customer_id FK
        datetime start_at
        datetime end_at
        varchar status
        datetime active_start_at "Generated UK safety net"
    }
    REMINDERS {
        bigint id PK
        bigint booking_id FK
        varchar type
        datetime scheduled_for
        datetime sent_at
        int attempts
        varchar status
    }
```

## 5. Sequence Diagram — Double-Booking Prevention

```mermaid
sequenceDiagram
    participant C1 as Customer A
    participant C2 as Customer B
    participant API as Spring Boot BookingService
    participant DB as MySQL 8

    par Simultaneous Booking Requests for 10:00 AM
        C1->>API: POST /api/bookings (10:00 AM)
        C2->>API: POST /api/bookings (10:00 AM)
    end

    API->>DB: TX1: SELECT * FROM providers WHERE id=1 FOR UPDATE
    Note over DB: Row locked by TX1; TX2 waits!
    API->>DB: TX1: Check overlapping CONFIRMED bookings (0 found)
    API->>DB: TX1: INSERT booking + reminders (COMMIT)
    DB-->>API: TX1 Committed
    API-->>C1: 201 Created

    DB-->>API: TX2 acquires row lock now
    API->>DB: TX2: Check overlapping CONFIRMED bookings (1 found!)
    API->>DB: TX2: ROLLBACK
    API-->>C2: 409 Conflict ("Slot already booked")
```

## 6. Sequence Diagram — Idempotent Reminder Scheduler

```mermaid
sequenceDiagram
    participant S1 as App Instance 1
    participant S2 as App Instance 2
    participant Lock as shedlock table
    participant DB as reminders table
    participant SMTP as JavaMailSender / Mailpit

    S1->>Lock: Try lock "sendDueReminders"
    S2->>Lock: Try lock "sendDueReminders"
    Lock-->>S1: Lock Acquired
    Lock-->>S2: Skipped (already locked)
    S1->>DB: SELECT WHERE status IN (PENDING,RETRY) AND sent_at IS NULL AND scheduled_for <= NOW()
    loop Each due reminder
        S1->>SMTP: Send email (24h or 1h reminder)
        alt Email sent
            S1->>DB: UPDATE sent_at=NOW(), status='SENT', attempts=attempts+1
        else SMTP error
            S1->>DB: UPDATE last_error=..., attempts=attempts+1, status='RETRY' or 'FAILED'
        end
    end
    S1->>Lock: Release lock
```

## 7. Frequently Asked Viva & Interview Questions

1. **Why store all timestamps in UTC instead of `Asia/Kolkata`?**
   - Avoids daylight-saving drift, server-location bugs, and inconsistent comparisons. MySQL stores UTC instants (`DATETIME(6)`), the JVM defaults to UTC, and `Asia/Kolkata` is applied only when computing daily working windows and displaying times in the React UI.
2. **Why isn't checking `existsOverlapping()` before `insert()` enough to prevent double-booking?**
   - Classic race condition (*check-then-act*). Under concurrent requests, two transactions both see 0 overlaps and both insert. Locking the provider row with `SELECT ... FOR UPDATE` serializes bookings per provider, and the generated-column unique index (`uk_provider_active_start`) acts as a database-level safety net.
3. **Why use a MySQL generated column `active_start_at` for the unique constraint?**
   - If you put a plain `UNIQUE (provider_id, start_at)`, cancelled bookings would permanently block re-booking that slot. Using `CASE WHEN status = 'CONFIRMED' THEN start_at ELSE NULL END` lets cancelled slots be re-booked because MySQL ignores `NULL` values in unique indexes.
4. **How are reminders made idempotent?**
   - Unique key `(booking_id, type)`, query filter `sent_at IS NULL`, runtime guard before calling SMTP, updating `sent_at` + `status='SENT'` immediately after delivery, and retry cap (`attempts < max_attempts`).
5. **Why is ShedLock needed?**
   - If you scale horizontally to 2+ backend containers behind a load balancer, every container's `@Scheduled` method fires every minute. ShedLock coordinates via the `shedlock` database table so only one container runs the batch.
6. **Why Testcontainers instead of H2 for integration tests?**
   - H2 does not perfectly replicate MySQL locking semantics or MySQL generated-column unique constraints. Testcontainers spins up a real MySQL 8.4 Docker container for trustworthy verification.
