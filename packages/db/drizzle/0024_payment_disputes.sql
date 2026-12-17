-- Chargebacks reported by the payment gateway. Hand-written like 0007-0023. Idempotent.
ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "dispute_id" text;
--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "dispute_status" text;
--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "dispute_reason" text;
--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "dispute_due_at" timestamptz;
