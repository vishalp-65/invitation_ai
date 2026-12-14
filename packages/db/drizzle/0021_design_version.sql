-- Editor sync: every saved change to events.design bumps design_version, so two devices editing
-- the same card can't silently overwrite each other (the client sends the version it edited).
-- Hand-written like 0007-0020. Idempotent.
ALTER TABLE "events" ADD COLUMN IF NOT EXISTS "design_version" integer DEFAULT 0 NOT NULL;
