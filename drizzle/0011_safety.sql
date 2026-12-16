-- Safety loop (lib/safety-loop.mjs): who confirmed contact while an open case was being raised again, and when.
-- Rounds themselves are not stored: they follow from the stored times when the state is read. Nothing is sent.
ALTER TABLE demo ADD COLUMN safety_confirmed INTEGER;
--> statement-breakpoint
ALTER TABLE demo ADD COLUMN safety_by TEXT;
