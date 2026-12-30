-- =====================================================================
-- V2: Clinic profile details & doctor clinical consultation notes
-- =====================================================================

ALTER TABLE app_settings
    ADD COLUMN contact_phone  VARCHAR(40)  NULL,
    ADD COLUMN contact_email  VARCHAR(180) NULL,
    ADD COLUMN clinic_address VARCHAR(300) NULL;

ALTER TABLE bookings
    ADD COLUMN clinical_notes VARCHAR(1000) NULL;
