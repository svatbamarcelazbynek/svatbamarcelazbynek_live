CREATE TABLE "achievements" (
	"id" text PRIMARY KEY NOT NULL,
	"title" text NOT NULL,
	"description" text NOT NULL,
	"icon" text NOT NULL,
	"type" text NOT NULL,
	"requirement_action" text NOT NULL,
	"requirement_count" integer NOT NULL,
	"requirement_timeframe" integer,
	"points" integer NOT NULL,
	"rarity" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "user_achievements" ALTER COLUMN "progress" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "user_achievements" ADD COLUMN "created_at" timestamp DEFAULT now() NOT NULL;