-- One case for every screen (2026-12-29 UX audit, stage 3): the family alert of a dashboards' case (/api/loop) is the
-- demo row of the same account, linked by the case id. NULL for a run started on the phone (the alert test bench).
ALTER TABLE demo ADD COLUMN loop_id TEXT;
