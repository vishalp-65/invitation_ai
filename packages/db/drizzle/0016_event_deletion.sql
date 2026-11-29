-- Host-deleted invitations: content, guests, files and links are erased; the empty row stays so
-- order records and free-plan usage (renders) survive. Hand-written like 0007-0015. Idempotent.
ALTER TABLE "events" ADD COLUMN IF NOT EXISTS "deleted_at" timestamp with time zone;
