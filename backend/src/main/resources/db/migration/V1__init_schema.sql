-- =====================================================================
-- CareSlot Appointment Booking System - Initial MySQL Schema (V1)
-- All timestamps are stored as DATETIME(6) strictly in UTC.
-- =====================================================================

CREATE TABLE users (
    id            BIGINT AUTO_INCREMENT PRIMARY KEY,
    name          VARCHAR(120) NOT NULL,
    email         VARCHAR(180) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    phone         VARCHAR(30),
    role          VARCHAR(20)  NOT NULL,
    timezone      VARCHAR(60)  NOT NULL DEFAULT 'Asia/Kolkata',
    created_at    DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT uk_users_email UNIQUE (email),
    CONSTRAINT chk_users_role CHECK (role IN ('ADMIN', 'PROVIDER', 'CUSTOMER'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE services (
    id               BIGINT AUTO_INCREMENT PRIMARY KEY,
    name             VARCHAR(120)   NOT NULL,
    description      VARCHAR(500),
    duration_minutes INT            NOT NULL,
    price            DECIMAL(10, 2) NOT NULL,
    active           BOOLEAN        NOT NULL DEFAULT TRUE,
    created_at       DATETIME(6)    NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT chk_services_duration CHECK (duration_minutes > 0 AND duration_minutes <= 480),
    CONSTRAINT chk_services_price CHECK (price >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE providers (
    id        BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id   BIGINT       NOT NULL,
    specialty VARCHAR(120) NOT NULL,
    bio       VARCHAR(500),
    active    BOOLEAN      NOT NULL DEFAULT TRUE,
    CONSTRAINT uk_providers_user UNIQUE (user_id),
    CONSTRAINT fk_providers_user FOREIGN KEY (user_id) REFERENCES users (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Normalized 3NF join table for Provider <-> Service (many-to-many)
CREATE TABLE provider_services (
    provider_id BIGINT NOT NULL,
    service_id  BIGINT NOT NULL,
    PRIMARY KEY (provider_id, service_id),
    CONSTRAINT fk_ps_provider FOREIGN KEY (provider_id) REFERENCES providers (id) ON DELETE CASCADE,
    CONSTRAINT fk_ps_service  FOREIGN KEY (service_id)  REFERENCES services (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Weekly recurring schedule rules (WORKING windows and BREAK windows)
-- Times are interpreted in the business default timezone (e.g. Asia/Kolkata).
CREATE TABLE availability_rules (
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

-- Specific leave / time-off date-time ranges (stored in UTC)
CREATE TABLE time_off (
    id          BIGINT AUTO_INCREMENT PRIMARY KEY,
    provider_id BIGINT       NOT NULL,
    start_at    DATETIME(6)  NOT NULL,
    end_at      DATETIME(6)  NOT NULL,
    reason      VARCHAR(255),
    CONSTRAINT fk_timeoff_provider FOREIGN KEY (provider_id) REFERENCES providers (id) ON DELETE CASCADE,
    CONSTRAINT chk_timeoff_range CHECK (end_at > start_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX idx_timeoff_provider_range ON time_off (provider_id, start_at, end_at);

-- Bookings table with DB-level safety net against exact duplicate active start slots.
-- Primary overlap defense: SELECT ... FROM providers WHERE id = ? FOR UPDATE inside @Transactional.
-- Safety net: MySQL generated stored column holds start_at only for CONFIRMED bookings; UNIQUE enforces no duplicate.
CREATE TABLE bookings (
    id                  BIGINT AUTO_INCREMENT PRIMARY KEY,
    provider_id         BIGINT         NOT NULL,
    service_id          BIGINT         NOT NULL,
    customer_id         BIGINT         NOT NULL,
    start_at            DATETIME(6)    NOT NULL,
    end_at              DATETIME(6)    NOT NULL,
    status              VARCHAR(20)    NOT NULL DEFAULT 'CONFIRMED',
    total_price         DECIMAL(10, 2) NOT NULL,
    notes               VARCHAR(500),
    cancellation_reason VARCHAR(300),
    created_at          DATETIME(6)    NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at          DATETIME(6)    NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
    active_start_at     DATETIME(6) GENERATED ALWAYS AS (
        CASE WHEN status = 'CONFIRMED' THEN start_at ELSE NULL END
    ) STORED,
    CONSTRAINT fk_bookings_provider FOREIGN KEY (provider_id) REFERENCES providers (id),
    CONSTRAINT fk_bookings_service  FOREIGN KEY (service_id)  REFERENCES services (id),
    CONSTRAINT fk_bookings_customer FOREIGN KEY (customer_id) REFERENCES users (id),
    CONSTRAINT chk_bookings_range CHECK (end_at > start_at),
    CONSTRAINT chk_bookings_status CHECK (status IN ('CONFIRMED', 'CANCELLED', 'COMPLETED', 'NO_SHOW')),
    CONSTRAINT uk_provider_active_start UNIQUE (provider_id, active_start_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX idx_bookings_provider_time ON bookings (provider_id, status, start_at, end_at);
CREATE INDEX idx_bookings_customer_time ON bookings (customer_id, start_at);

-- Idempotent email reminders (24 hours and 1 hour before each appointment)
CREATE TABLE reminders (
    id            BIGINT AUTO_INCREMENT PRIMARY KEY,
    booking_id    BIGINT       NOT NULL,
    type          VARCHAR(20)  NOT NULL,
    scheduled_for DATETIME(6)  NOT NULL,
    sent_at       DATETIME(6)  NULL,
    attempts      INT          NOT NULL DEFAULT 0,
    max_attempts  INT          NOT NULL DEFAULT 3,
    status        VARCHAR(20)  NOT NULL DEFAULT 'PENDING',
    last_error    VARCHAR(500),
    created_at    DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT uk_reminders_booking_type UNIQUE (booking_id, type),
    CONSTRAINT fk_reminders_booking FOREIGN KEY (booking_id) REFERENCES bookings (id) ON DELETE CASCADE,
    CONSTRAINT chk_reminders_type CHECK (type IN ('REMINDER_24H', 'REMINDER_1H')),
    CONSTRAINT chk_reminders_status CHECK (status IN ('PENDING', 'RETRY', 'SENT', 'CANCELLED', 'FAILED'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX idx_reminders_due ON reminders (status, scheduled_for, sent_at);

-- Single-row clinic settings table managed by Admin
CREATE TABLE app_settings (
    id                        BIGINT PRIMARY KEY,
    clinic_name               VARCHAR(150) NOT NULL DEFAULT 'CareSlot Clinic',
    default_timezone          VARCHAR(60)  NOT NULL DEFAULT 'Asia/Kolkata',
    cancellation_window_hours INT          NOT NULL DEFAULT 2,
    slot_interval_minutes     INT          NOT NULL DEFAULT 15,
    reminder_email_enabled    BOOLEAN      NOT NULL DEFAULT TRUE,
    updated_at                DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO app_settings (id, clinic_name, default_timezone, cancellation_window_hours, slot_interval_minutes, reminder_email_enabled)
VALUES (1, 'CareSlot Health Clinic', 'Asia/Kolkata', 2, 15, TRUE);

-- ShedLock distributed scheduler coordination table
CREATE TABLE shedlock (
    name       VARCHAR(64)  NOT NULL,
    lock_until TIMESTAMP(3) NOT NULL,
    locked_at  TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    locked_by  VARCHAR(255) NOT NULL,
    PRIMARY KEY (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
