CREATE TABLE "menu_items" (
	"id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"category" varchar NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"is_vegetarian" boolean DEFAULT false,
	"is_available" boolean DEFAULT true,
	"order_index" integer DEFAULT 0 NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "music_sections" (
	"id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"category" varchar NOT NULL,
	"title" text NOT NULL,
	"description" text NOT NULL,
	"is_active" boolean DEFAULT true,
	"order_index" integer DEFAULT 0 NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "photo_comments" (
	"id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"photo_id" varchar NOT NULL,
	"commenter_email" text NOT NULL,
	"commenter_name" text NOT NULL,
	"content" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "story_milestones" (
	"id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"year" varchar NOT NULL,
	"title" text NOT NULL,
	"description" text NOT NULL,
	"location" text,
	"highlight" boolean DEFAULT false,
	"icon_name" varchar DEFAULT 'Heart' NOT NULL,
	"order_index" integer DEFAULT 0 NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "timeline_events" (
	"id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"time" varchar NOT NULL,
	"title" text NOT NULL,
	"description" text NOT NULL,
	"location" text,
	"icon_name" varchar DEFAULT 'Clock' NOT NULL,
	"is_active" boolean DEFAULT false,
	"is_completed" boolean DEFAULT false,
	"order_index" integer DEFAULT 0 NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "wedding_details" (
	"id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"wedding_date" timestamp NOT NULL,
	"ceremony_time" varchar DEFAULT '12:00' NOT NULL,
	"venue" text DEFAULT 'Stará Pošta, Kovalovice 109' NOT NULL,
	"venue_address" text DEFAULT 'Kovalovice 109, 664 07 Kovalovice' NOT NULL,
	"groom_name" varchar DEFAULT 'Zbyněk' NOT NULL,
	"bride_name" varchar DEFAULT 'Marcela' NOT NULL,
	"description" text,
	"mapy_url" text DEFAULT 'https://mapy.cz/s/2bCb8',
	"google_maps_url" text DEFAULT 'https://maps.google.com/?q=Kovalovice+109',
	"dress_code" text,
	"special_instructions" text,
	"contact_email" varchar,
	"contact_phone" varchar,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "photo_likes" DROP CONSTRAINT "photo_likes_photo_id_uploaded_photos_id_fk";
--> statement-breakpoint
ALTER TABLE "user_behavior_logs" ALTER COLUMN "id" SET DATA TYPE varchar;--> statement-breakpoint
ALTER TABLE "user_behavior_logs" ALTER COLUMN "id" SET DEFAULT gen_random_uuid();--> statement-breakpoint
ALTER TABLE "quest_challenges" ADD COLUMN "unlock_date" timestamp;--> statement-breakpoint
ALTER TABLE "quest_challenges" ADD COLUMN "unlock_order" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "photo_comments" ADD CONSTRAINT "photo_comments_photo_id_uploaded_photos_id_fk" FOREIGN KEY ("photo_id") REFERENCES "public"."uploaded_photos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_comments_photo_id" ON "photo_comments" USING btree ("photo_id");--> statement-breakpoint
CREATE INDEX "idx_comments_created_at" ON "photo_comments" USING btree ("created_at");--> statement-breakpoint
ALTER TABLE "photo_likes" ADD CONSTRAINT "photo_likes_photo_id_uploaded_photos_id_fk" FOREIGN KEY ("photo_id") REFERENCES "public"."uploaded_photos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_photo_likes_photo_id" ON "photo_likes" USING btree ("photo_id");--> statement-breakpoint
CREATE INDEX "idx_photo_likes_voter" ON "photo_likes" USING btree ("voter_name");--> statement-breakpoint
CREATE UNIQUE INDEX "idx_photo_likes_unique" ON "photo_likes" USING btree ("photo_id","voter_name");--> statement-breakpoint
ALTER TABLE "uploaded_photos" DROP COLUMN "likes";