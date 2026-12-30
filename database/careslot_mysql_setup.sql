-- =====================================================================
-- CareSlot Appointment Booking System — Complete MySQL 8.0 Setup Script
-- Open & execute this file in MySQL Workbench, OR run:
--   & "C:\Program Files\MySQL\MySQL Server 8.0\bin\mysql.exe" -u root -p < careslot_mysql_setup.sql
--
-- Note: You can also let Spring Boot Flyway create & migrate these tables
-- automatically by starting the backend with your MySQL password.
-- All timestamps are stored strictly in UTC as DATETIME(6).
-- =====================================================================

CREATE DATABASE IF NOT EXISTS careslot_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE careslot_db;

-- 1. Users (Admins, Doctors/Providers, Patients/Customers)
CREATE TABLE IF NOT EXISTS users (
    id            BIGINT AUTO_INCREMENT PRIMARY KEY,
    name          VARCHAR(120) NOT NULL,
    email         VARCHAR(180) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    phone         VARCHAR(30)  NULL,
    role          VARCHAR(20)  NOT NULL,
    timezone      VARCHAR(60)  NOT NULL DEFAULT 'Asia/Kolkata',
    created_at    DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    consent_accepted_at DATETIME(6) NULL,
    CONSTRAINT uk_users_email UNIQUE (email),
    CONSTRAINT chk_users_role CHECK (role IN ('ADMIN', 'PROVIDER', 'CUSTOMER'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Services Catalog
CREATE TABLE IF NOT EXISTS services (
    id               BIGINT AUTO_INCREMENT PRIMARY KEY,
    name             VARCHAR(120)   NOT NULL,
    description      VARCHAR(500)   NULL,
    duration_minutes INT            NOT NULL,
    price            DECIMAL(10, 2) NOT NULL,
    active           BOOLEAN        NOT NULL DEFAULT TRUE,
    created_at       DATETIME(6)    NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT chk_services_duration CHECK (duration_minutes > 0 AND duration_minutes <= 480),
    CONSTRAINT chk_services_price CHECK (price >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Providers (Doctors / Staff + Receiving Payout Account + Assistant Details)
CREATE TABLE IF NOT EXISTS providers (
    id                  BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id             BIGINT       NOT NULL,
    doctor_code         VARCHAR(30)  NULL,
    specialty           VARCHAR(120) NOT NULL,
    bio                 VARCHAR(500) NULL,
    active              BOOLEAN      NOT NULL DEFAULT TRUE,
    upi_id              VARCHAR(120) NULL,
    account_holder_name VARCHAR(120) NULL,
    bank_name           VARCHAR(120) NULL,
    account_last4       VARCHAR(10)  NULL,
    ifsc_code           VARCHAR(20)  NULL,
    assistant_name      VARCHAR(120) NULL,
    assistant_email     VARCHAR(180) NULL,
    CONSTRAINT uk_providers_user UNIQUE (user_id),
    CONSTRAINT uk_providers_doctor_code UNIQUE (doctor_code),
    CONSTRAINT fk_providers_user FOREIGN KEY (user_id) REFERENCES users (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. Provider <-> Service Mapping (3NF Join Table)
CREATE TABLE IF NOT EXISTS provider_services (
    provider_id BIGINT NOT NULL,
    service_id  BIGINT NOT NULL,
    PRIMARY KEY (provider_id, service_id),
    CONSTRAINT fk_ps_provider FOREIGN KEY (provider_id) REFERENCES providers (id) ON DELETE CASCADE,
    CONSTRAINT fk_ps_service  FOREIGN KEY (service_id)  REFERENCES services (id)  ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. Weekly Working Hours & Breaks
CREATE TABLE IF NOT EXISTS availability_rules (
    id          BIGINT AUTO_INCREMENT PRIMARY KEY,
    provider_id BIGINT      NOT NULL,
    day_of_week VARCHAR(12) NOT NULL,
    start_time  TIME        NOT NULL,
    end_time    TIME        NOT NULL,
    rule_type   VARCHAR(10) NOT NULL DEFAULT 'WORKING',
    CONSTRAINT fk_avail_provider FOREIGN KEY (provider_id) REFERENCES providers (id) ON DELETE CASCADE,
    CONSTRAINT chk_avail_day CHECK (day_of_week IN ('MONDAY','TUESDAY','WEDNESDAY','THURSDAY','FRIDAY','SATURDAY','SUNDAY')),
    CONSTRAINT chk_avail_type CHECK (rule_type IN ('WORKING', 'BREAK')),
    CONSTRAINT chk_avail_times CHECK (end_time > start_time)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX idx_avail_provider_day ON availability_rules (provider_id, day_of_week);

-- 6. Doctor Time Off / Leave Ranges (UTC)
CREATE TABLE IF NOT EXISTS time_off (
    id          BIGINT AUTO_INCREMENT PRIMARY KEY,
    provider_id BIGINT       NOT NULL,
    start_at    DATETIME(6)  NOT NULL,
    end_at      DATETIME(6)  NOT NULL,
    reason      VARCHAR(255) NULL,
    CONSTRAINT fk_timeoff_provider FOREIGN KEY (provider_id) REFERENCES providers (id) ON DELETE CASCADE,
    CONSTRAINT chk_timeoff_range CHECK (end_at > start_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX idx_timeoff_provider_range ON time_off (provider_id, start_at, end_at);

-- 7. Bookings (with DB-level safety net against duplicate active slot starts)
CREATE TABLE IF NOT EXISTS bookings (
    id                  BIGINT AUTO_INCREMENT PRIMARY KEY,
    provider_id         BIGINT         NOT NULL,
    service_id          BIGINT         NOT NULL,
    customer_id         BIGINT         NOT NULL,
    start_at            DATETIME(6)    NOT NULL,
    end_at              DATETIME(6)    NOT NULL,
    status              VARCHAR(20)    NOT NULL DEFAULT 'PENDING_PAYMENT',
    payment_status      VARCHAR(20)    NOT NULL DEFAULT 'UNPAID',
    transaction_ref     VARCHAR(80)    NULL,
    gateway_order_id    VARCHAR(64)    NULL,
    total_price         DECIMAL(10, 2) NOT NULL,
    notes               VARCHAR(500)   NULL,
    clinical_notes      TEXT           NULL,
    cancellation_reason VARCHAR(300)   NULL,
    created_at          DATETIME(6)    NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at          DATETIME(6)    NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
    active_start_at     DATETIME(6) GENERATED ALWAYS AS (
        CASE WHEN status IN ('PENDING_PAYMENT', 'PENDING_SCHEDULE', 'CONFIRMED') THEN start_at ELSE NULL END
    ) STORED,
    CONSTRAINT fk_bookings_provider FOREIGN KEY (provider_id) REFERENCES providers (id),
    CONSTRAINT fk_bookings_service  FOREIGN KEY (service_id)  REFERENCES services (id),
    CONSTRAINT fk_bookings_customer FOREIGN KEY (customer_id) REFERENCES users (id),
    CONSTRAINT chk_bookings_range CHECK (end_at > start_at),
    CONSTRAINT chk_bookings_status CHECK (
        status IN ('PENDING_PAYMENT', 'PENDING_SCHEDULE', 'CONFIRMED', 'CANCELLED', 'COMPLETED', 'NO_SHOW')
    ),
    CONSTRAINT chk_bookings_payment_status CHECK (payment_status IN ('UNPAID', 'PAID', 'REFUNDED')),
    CONSTRAINT uk_provider_active_start UNIQUE (provider_id, active_start_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX idx_bookings_provider_time ON bookings (provider_id, status, start_at, end_at);
CREATE INDEX idx_bookings_customer_time ON bookings (customer_id, start_at);
CREATE INDEX idx_bookings_gateway_order ON bookings (gateway_order_id);

-- 8. Payments Ledger (Direct-to-Doctor Account)
CREATE TABLE IF NOT EXISTS payments (
    id               BIGINT AUTO_INCREMENT PRIMARY KEY,
    booking_id       BIGINT         NOT NULL,
    provider_id      BIGINT         NOT NULL,
    customer_id      BIGINT         NOT NULL,
    amount           DECIMAL(10, 2) NOT NULL,
    currency         VARCHAR(10)    NOT NULL DEFAULT 'INR',
    payment_method   VARCHAR(30)    NOT NULL,
    transaction_ref  VARCHAR(80)    NOT NULL,
    gateway_refund_id VARCHAR(80)   NULL,
    credited_account VARCHAR(200)   NOT NULL,
    status           VARCHAR(20)    NOT NULL DEFAULT 'PAID',
    paid_at          DATETIME(6)    NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    refunded_at      DATETIME(6)    NULL,
    CONSTRAINT uk_payments_tx_ref UNIQUE (transaction_ref),
    CONSTRAINT fk_payments_booking  FOREIGN KEY (booking_id)  REFERENCES bookings (id),
    CONSTRAINT fk_payments_provider FOREIGN KEY (provider_id) REFERENCES providers (id),
    CONSTRAINT fk_payments_customer FOREIGN KEY (customer_id) REFERENCES users (id),
    CONSTRAINT chk_payments_status CHECK (status IN ('PAID', 'REFUNDED'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX idx_payments_provider ON payments (provider_id, status);
CREATE INDEX idx_payments_booking  ON payments (booking_id);

-- 9. Idempotent Scheduled Reminders (24h & 1h before appointment)
CREATE TABLE IF NOT EXISTS reminders (
    id            BIGINT AUTO_INCREMENT PRIMARY KEY,
    booking_id    BIGINT       NOT NULL,
    type          VARCHAR(20)  NOT NULL,
    scheduled_for DATETIME(6)  NOT NULL,
    sent_at       DATETIME(6)  NULL,
    attempts      INT          NOT NULL DEFAULT 0,
    max_attempts  INT          NOT NULL DEFAULT 3,
    status        VARCHAR(20)  NOT NULL DEFAULT 'PENDING',
    last_error    VARCHAR(500) NULL,
    created_at    DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT uk_reminders_booking_type UNIQUE (booking_id, type),
    CONSTRAINT fk_reminders_booking FOREIGN KEY (booking_id) REFERENCES bookings (id) ON DELETE CASCADE,
    CONSTRAINT chk_reminders_type CHECK (type IN ('REMINDER_24H', 'REMINDER_1H')),
    CONSTRAINT chk_reminders_status CHECK (status IN ('PENDING', 'RETRY', 'SENT', 'CANCELLED', 'FAILED'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX idx_reminders_due ON reminders (status, scheduled_for, sent_at);

-- 10. Clinic Settings (Singleton Row)
CREATE TABLE IF NOT EXISTS app_settings (
    id                        BIGINT PRIMARY KEY,
    clinic_name               VARCHAR(150) NOT NULL DEFAULT 'CareSlot Clinic',
    default_timezone          VARCHAR(60)  NOT NULL DEFAULT 'Asia/Kolkata',
    cancellation_window_hours INT          NOT NULL DEFAULT 2,
    slot_interval_minutes     INT          NOT NULL DEFAULT 15,
    reminder_email_enabled    BOOLEAN      NOT NULL DEFAULT TRUE,
    contact_phone             VARCHAR(40)  NULL,
    contact_email             VARCHAR(180) NULL,
    clinic_address            VARCHAR(300) NULL,
    updated_at                DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO app_settings (id, clinic_name, default_timezone, cancellation_window_hours, slot_interval_minutes, reminder_email_enabled)
VALUES (1, 'CareSlot Clinic', 'Asia/Kolkata', 2, 15, TRUE);

-- 11. ShedLock Distributed Scheduler Coordination
CREATE TABLE IF NOT EXISTS shedlock (
    name       VARCHAR(64)  NOT NULL,
    lock_until TIMESTAMP(3) NOT NULL,
    locked_at  TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    locked_by  VARCHAR(255) NOT NULL,
    PRIMARY KEY (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 12. Multi-Clinic Registry (Separate Clinic User ID & Password per clinic)
CREATE TABLE IF NOT EXISTS clinics (
    id                        BIGINT AUTO_INCREMENT PRIMARY KEY,
    clinic_code               VARCHAR(30)  NOT NULL,
    name                      VARCHAR(150) NOT NULL,
    password_hash             VARCHAR(255) NOT NULL,
    phone                     VARCHAR(40)  NULL,
    email                     VARCHAR(180) NULL,
    address                   VARCHAR(300) NULL,
    timezone                  VARCHAR(60)  NOT NULL DEFAULT 'Asia/Kolkata',
    cancellation_window_hours INT          NOT NULL DEFAULT 2,
    slot_interval_minutes     INT          NOT NULL DEFAULT 15,
    reminder_email_enabled    BOOLEAN      NOT NULL DEFAULT TRUE,
    active                    BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at                DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT uk_clinics_code UNIQUE (clinic_code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 13. Immutable Audit Log
CREATE TABLE IF NOT EXISTS audit_logs (
    id            BIGINT AUTO_INCREMENT PRIMARY KEY,
    actor_user_id BIGINT       NULL,
    actor_email   VARCHAR(180) NULL,
    actor_role    VARCHAR(20)  NULL,
    action        VARCHAR(80)  NOT NULL,
    entity_type   VARCHAR(50)  NOT NULL,
    entity_id     VARCHAR(64)  NULL,
    details       VARCHAR(500) NULL,
    created_at    DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX idx_audit_created ON audit_logs (created_at);
CREATE INDEX idx_audit_entity  ON audit_logs (entity_type, entity_id);

-- 14. In-App Patient Notifications
CREATE TABLE IF NOT EXISTS notifications (
    id         BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id    BIGINT       NOT NULL,
    title      VARCHAR(160) NOT NULL,
    message    VARCHAR(600) NOT NULL,
    type       VARCHAR(30)  NOT NULL DEFAULT 'INFO',
    read_flag  BOOLEAN      NOT NULL DEFAULT FALSE,
    created_at DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT fk_notifications_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX idx_notifications_user ON notifications (user_id, created_at);

-- Verify tables created
SHOW TABLES;
