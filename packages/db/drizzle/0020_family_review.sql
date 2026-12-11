-- Family review: a no-login link where family can approve the invitation or ask for a change before it goes out. Hand-written like 0007-0019. Idempotent.
CREATE TABLE IF NOT EXISTS "event_review_links" (
	"event_id" uuid PRIMARY KEY NOT NULL REFERENCES "events"("id") ON DELETE cascade,
	"key" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "event_review_links_key_idx" ON "event_review_links" ("key");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "event_feedback" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"event_id" uuid NOT NULL REFERENCES "events"("id") ON DELETE cascade,
	"name" text NOT NULL,
	"verdict" text NOT NULL,
	"message" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "event_feedback_event_idx" ON "event_feedback" ("event_id","created_at");
