-- Admin-managed gallery filter tags (facet heading, search keywords, design targets). Hand-written like 0007-0017. Idempotent.
CREATE TABLE IF NOT EXISTS "filter_tags" (
	"id" text PRIMARY KEY NOT NULL,
	"label" text NOT NULL,
	"label_hi" text,
	"facet" text DEFAULT 'Collection' NOT NULL,
	"keywords" text[] DEFAULT '{}'::text[] NOT NULL,
	"targets" text[] DEFAULT '{}'::text[] NOT NULL,
	"sort_order" integer DEFAULT 100 NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"updated_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "filter_tags" ADD CONSTRAINT "filter_tags_updated_by_users_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "filter_tags_facet_sort_order_index" ON "filter_tags" USING btree ("facet","sort_order");
