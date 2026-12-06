-- Demo research data: a random pseudonym per account and an append-only audit list (JSON).
-- In a real study the pseudonym key table lives apart from the study data, with a trusted party.
CREATE TABLE research (
  owner TEXT PRIMARY KEY NOT NULL,
  pseudonym TEXT NOT NULL,
  created INTEGER NOT NULL,
  audit TEXT NOT NULL DEFAULT '[]'
);
