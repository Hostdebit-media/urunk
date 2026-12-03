-- V5.1.4.1 additive attribution migration.
-- Apply once after confirming the current crm_leads columns with PRAGMA table_info.
-- Existing rows remain valid; all new fields default to empty strings.
ALTER TABLE crm_leads ADD COLUMN utm_term TEXT NOT NULL DEFAULT '';
ALTER TABLE crm_leads ADD COLUMN utm_content TEXT NOT NULL DEFAULT '';
ALTER TABLE crm_leads ADD COLUMN utm_id TEXT NOT NULL DEFAULT '';
ALTER TABLE crm_leads ADD COLUMN gclid TEXT NOT NULL DEFAULT '';
ALTER TABLE crm_leads ADD COLUMN gbraid TEXT NOT NULL DEFAULT '';
ALTER TABLE crm_leads ADD COLUMN wbraid TEXT NOT NULL DEFAULT '';
ALTER TABLE crm_leads ADD COLUMN msclkid TEXT NOT NULL DEFAULT '';
ALTER TABLE crm_leads ADD COLUMN ga_client_id TEXT NOT NULL DEFAULT '';
ALTER TABLE crm_leads ADD COLUMN first_touch_at TEXT NOT NULL DEFAULT '';
ALTER TABLE crm_leads ADD COLUMN last_touch_at TEXT NOT NULL DEFAULT '';
