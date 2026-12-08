-- Demo messaging: one JSON state per account (channels, messages, read markers, parental consent), see lib/chat.mjs.
-- Written with a conditional UPDATE, so concurrent sends never overwrite each other. Fictional people only.
CREATE TABLE chat (
  owner TEXT PRIMARY KEY NOT NULL,
  state TEXT NOT NULL
);
