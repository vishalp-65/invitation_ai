-- What happened to a payment after checkout opened: failed tries, gateway checks, refund progress.
-- Hand-written like 0007-0022. Idempotent.
ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "failed_at" timestamptz;
--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "failure_reason" text;
--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "failure_mailed_at" timestamptz;
--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "gateway_checked_at" timestamptz;
--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "refund_status" text;
--> statement-breakpoint
-- Refund webhooks name the payment, not the order.
CREATE INDEX IF NOT EXISTS "orders_payment_idx" ON "orders" ("provider_payment_id") WHERE "provider_payment_id" IS NOT NULL;
--> statement-breakpoint
-- Health check: refunds the bank sent back (normally none).
CREATE INDEX IF NOT EXISTS "orders_refund_failed_idx" ON "orders" ("refunded_at") WHERE "refund_status" = 'failed';
