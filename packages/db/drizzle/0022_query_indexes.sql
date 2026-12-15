-- Indexes for lookups that scanned whole tables, and one index the primary key already covers.
-- Hand-written like 0007-0021. Idempotent.

-- Every dashboard load looks for co-host invites waiting for this email.
CREATE INDEX IF NOT EXISTS "event_members_pending_idx" ON "event_members" ("email") WHERE "user_id" IS NULL;
--> statement-breakpoint
-- Custom link names are compared with existing codes in any letter case.
CREATE INDEX IF NOT EXISTS "events_short_code_lower_idx" ON "events" (lower("short_code"));
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "guests_short_code_lower_idx" ON "guests" (lower("short_code"));
--> statement-breakpoint
-- Template popularity (gallery order), counted every minute.
CREATE INDEX IF NOT EXISTS "events_template_idx" ON "events" ("template_id");
--> statement-breakpoint
-- Foreign keys: deleting the parent row scanned the child table.
CREATE INDEX IF NOT EXISTS "rsvps_function_idx" ON "rsvps" ("function_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "site_gifts_guest_idx" ON "site_gifts" ("guest_id") WHERE "guest_id" IS NOT NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "site_wishes_guest_idx" ON "site_wishes" ("guest_id") WHERE "guest_id" IS NOT NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "print_orders_event_idx" ON "print_orders" ("event_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "print_orders_render_idx" ON "print_orders" ("render_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "marketplace_templates_designer_idx" ON "marketplace_templates" ("designer_id");
--> statement-breakpoint
-- "How many automation mails did this person get lately": the older indexes lead with automation_id.
CREATE INDEX IF NOT EXISTS "email_automation_sends_user_idx" ON "email_automation_sends" ("user_id", "created_at");
--> statement-breakpoint
-- Health checks every 10 minutes: unfinished renders and half-done refunds (a handful of rows).
CREATE INDEX IF NOT EXISTS "renders_open_idx" ON "renders" ("created_at") WHERE "status" IN ('queued', 'processing');
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "orders_refund_claim_idx" ON "orders" ("refund_id") WHERE "refund_id" LIKE 'pending%';
--> statement-breakpoint
-- The primary key (day, visitor_id) already serves day ranges.
DROP INDEX IF EXISTS "activity_daily_day_idx";
