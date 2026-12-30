-- =====================================================================
-- V4: Unique Doctor Staff ID (e.g. DOC-1001) for Doctor Portal login
-- =====================================================================

ALTER TABLE providers
    ADD COLUMN doctor_code VARCHAR(30) NULL,
    ADD CONSTRAINT uk_providers_doctor_code UNIQUE (doctor_code);
