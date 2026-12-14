-- Clinic ↔ emergency department case per account (lib/care-loop.mjs): one JSON object, written with a conditional UPDATE.
-- Nothing is sent to any service; the clinic, the hospital and the patients are fictional.
CREATE TABLE loop (
  owner TEXT PRIMARY KEY NOT NULL,
  state TEXT NOT NULL
);
