-- =====================================================================
-- V5: Multi-clinic registry with separate per-clinic User ID & Password
-- =====================================================================

CREATE TABLE clinics (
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
