-- =====================================================================
-- V7: Production hardening — refunds, encrypted clinical notes,
--     audit logs, in-app notifications, and DPDP consent tracking
-- =====================================================================

-- 1. Refund tracking on payments ledger
ALTER TABLE payments
    ADD COLUMN gateway_refund_id VARCHAR(80) NULL;

-- 2. Widen clinical_notes column to hold AES-256-GCM Base64 ciphertext safely
ALTER TABLE bookings
    MODIFY COLUMN clinical_notes TEXT NULL;

-- 3. DPDP Act consent timestamp on user accounts
ALTER TABLE users
    ADD COLUMN consent_accepted_at DATETIME(6) NULL;

-- 4. Immutable audit log for sensitive patient & payment actions
CREATE TABLE audit_logs (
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

-- 5. In-app notifications for patients (confirmations, reminders, refunds)
CREATE TABLE notifications (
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
