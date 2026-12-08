-- Simulated ZRM case per account (lib/zrm.mjs): one JSON object bound to the demo run, written with a conditional UPDATE.
-- Nothing is sent to any service; all places and people are fictional.
CREATE TABLE zrm (
  owner TEXT PRIMARY KEY NOT NULL,
  state TEXT NOT NULL
);
