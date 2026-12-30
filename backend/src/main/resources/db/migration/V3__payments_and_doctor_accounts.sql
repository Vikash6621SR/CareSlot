-- =====================================================================
-- V3: Payment checkout, doctor receiving accounts & assistant scheduling
-- =====================================================================

-- 1. Add receiving account & assistant details to providers
ALTER TABLE providers
    ADD COLUMN upi_id              VARCHAR(120) NULL,
    ADD COLUMN account_holder_name VARCHAR(120) NULL,
    ADD COLUMN bank_name           VARCHAR(120) NULL,
    ADD COLUMN account_last4       VARCHAR(10)  NULL,
    ADD COLUMN ifsc_code           VARCHAR(20)  NULL,
    ADD COLUMN assistant_name      VARCHAR(120) NULL,
    ADD COLUMN assistant_email     VARCHAR(180) NULL;

-- 2. Add payment tracking to bookings & expand status lifecycle
ALTER TABLE bookings DROP INDEX uk_provider_active_start;
ALTER TABLE bookings DROP COLUMN active_start_at;
ALTER TABLE bookings DROP CHECK chk_bookings_status;

ALTER TABLE bookings
    ADD COLUMN payment_status  VARCHAR(20) NOT NULL DEFAULT 'UNPAID',
    ADD COLUMN transaction_ref VARCHAR(80) NULL,
    ADD CONSTRAINT chk_bookings_status CHECK (
        status IN ('PENDING_PAYMENT', 'PENDING_SCHEDULE', 'CONFIRMED', 'CANCELLED', 'COMPLETED', 'NO_SHOW')
    ),
    ADD CONSTRAINT chk_bookings_payment_status CHECK (
        payment_status IN ('UNPAID', 'PAID', 'REFUNDED')
    ),
    ADD COLUMN active_start_at DATETIME(6) GENERATED ALWAYS AS (
        CASE WHEN status IN ('PENDING_PAYMENT', 'PENDING_SCHEDULE', 'CONFIRMED') THEN start_at ELSE NULL END
    ) STORED,
    ADD CONSTRAINT uk_provider_active_start UNIQUE (provider_id, active_start_at);

-- 3. Create payments ledger table (records every payment credited to a doctor's account)
CREATE TABLE payments (
    id               BIGINT AUTO_INCREMENT PRIMARY KEY,
    booking_id       BIGINT         NOT NULL,
    provider_id      BIGINT         NOT NULL,
    customer_id      BIGINT         NOT NULL,
    amount           DECIMAL(10, 2) NOT NULL,
    currency         VARCHAR(10)    NOT NULL DEFAULT 'INR',
    payment_method   VARCHAR(30)    NOT NULL,
    transaction_ref  VARCHAR(80)    NOT NULL,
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
