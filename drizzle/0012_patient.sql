-- Patient controls (lib/patient-trend.mjs): which way the fictional reading goes, as a short log "trend@sample;…",
-- and when the patient said on the phone that the alarm is seen (not contact with a carer). Nothing is sent.
ALTER TABLE demo ADD COLUMN trend_log TEXT;
--> statement-breakpoint
ALTER TABLE demo ADD COLUMN patient_seen INTEGER;
