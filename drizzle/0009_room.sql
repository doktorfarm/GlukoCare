-- Shared demo room: a host account opens a room with a short code; other signed-in accounts that join with the code
-- see and drive the host's simulation (demo, messages, ZRM). Research data (pseudonym, access log) stays per account.
-- Fictional data only. A room ends at `expires` (a demo parameter); closing sets it to the time of closing.
CREATE TABLE room (
  host TEXT PRIMARY KEY NOT NULL,
  code TEXT NOT NULL,
  created INTEGER NOT NULL,
  expires INTEGER NOT NULL
);
-- Which room an account has joined; code NULL after leaving.
CREATE TABLE room_member (
  account TEXT PRIMARY KEY NOT NULL,
  code TEXT,
  joined INTEGER NOT NULL
);
