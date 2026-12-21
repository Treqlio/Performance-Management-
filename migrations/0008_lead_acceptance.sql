-- What each registrant confirmed on the early-access form, and when. The
-- versions are the "last updated" dates of the documents they were shown;
-- accepted_at is the server's clock (Unix ms). Rows created before this
-- migration keep '' / 0 / NULL: no confirmation was recorded for them.
-- age_confirmed is the person's own declaration, not verified evidence.
ALTER TABLE leads ADD COLUMN age_confirmed INTEGER NOT NULL DEFAULT 0;
ALTER TABLE leads ADD COLUMN terms_version TEXT NOT NULL DEFAULT '';
ALTER TABLE leads ADD COLUMN privacy_version TEXT NOT NULL DEFAULT '';
ALTER TABLE leads ADD COLUMN accepted_at INTEGER;
