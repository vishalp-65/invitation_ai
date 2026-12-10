-- Admin email notifications: typed campaigns with richer audiences, automations, product-update opt-out. Hand-written like 0007-0018. Idempotent.
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "product_emails" boolean DEFAULT true NOT NULL;
--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "whatsapp_offers" boolean DEFAULT false NOT NULL;
--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "whatsapp_updates" boolean DEFAULT true NOT NULL;
--> statement-breakpoint
ALTER TABLE "email_campaigns" ADD COLUMN IF NOT EXISTS "hero_image_url" text;
--> statement-breakpoint
ALTER TABLE "email_campaigns" ADD COLUMN IF NOT EXISTS "type" text DEFAULT 'offer' NOT NULL;
--> statement-breakpoint
ALTER TABLE "email_campaigns" ADD COLUMN IF NOT EXISTS "audience_spec" jsonb;
--> statement-breakpoint
ALTER TABLE "email_campaigns" ADD COLUMN IF NOT EXISTS "hi" jsonb;
--> statement-breakpoint
ALTER TABLE "email_campaigns" ADD COLUMN IF NOT EXISTS "channel" text DEFAULT 'email' NOT NULL;
--> statement-breakpoint
ALTER TABLE "email_campaigns" ADD COLUMN IF NOT EXISTS "whatsapp_text" text;
--> statement-breakpoint
ALTER TABLE "email_campaigns" ADD COLUMN IF NOT EXISTS "whatsapp_sent_count" integer DEFAULT 0 NOT NULL;
--> statement-breakpoint
ALTER TABLE "email_campaigns" ADD COLUMN IF NOT EXISTS "whatsapp_failed_count" integer DEFAULT 0 NOT NULL;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "email_automations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"type" text NOT NULL,
	"trigger" text NOT NULL,
	"config" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"audience" jsonb NOT NULL,
	"subject" text NOT NULL,
	"preheader" text,
	"heading" text NOT NULL,
	"body" text NOT NULL,
	"cta_label" text,
	"cta_url" text,
	"coupon_code" text,
	"hero_image_url" text,
	"hi" jsonb,
	"channel" text DEFAULT 'email' NOT NULL,
	"whatsapp_text" text,
	"whatsapp_sent_count" integer DEFAULT 0 NOT NULL,
	"active" boolean DEFAULT false NOT NULL,
	"sent_count" integer DEFAULT 0 NOT NULL,
	"delivered_count" integer DEFAULT 0 NOT NULL,
	"opened_count" integer DEFAULT 0 NOT NULL,
	"clicked_count" integer DEFAULT 0 NOT NULL,
	"last_run_at" timestamp with time zone,
	"last_sent_at" timestamp with time zone,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "email_automations" ADD CONSTRAINT "email_automations_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "email_automations_active_idx" ON "email_automations" USING btree ("active");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "email_automation_sends" (
	"automation_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"period" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "email_automation_sends_automation_id_user_id_period_pk" PRIMARY KEY("automation_id","user_id","period")
);
--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "email_automation_sends" ADD CONSTRAINT "email_automation_sends_automation_id_email_automations_id_fk" FOREIGN KEY ("automation_id") REFERENCES "public"."email_automations"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "email_automation_sends" ADD CONSTRAINT "email_automation_sends_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "email_automation_sends_created_idx" ON "email_automation_sends" USING btree ("automation_id","created_at");
--> statement-breakpoint
-- Segment queries filter on last activity and event dates.
CREATE INDEX IF NOT EXISTS "users_last_seen_idx" ON "users" USING btree ("last_seen_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "event_functions_starts_idx" ON "event_functions" USING btree ("starts_at");
