
CREATE TABLE IF NOT EXISTS "wedding_details" (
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

-- Insert default wedding details
INSERT INTO "wedding_details" (
  "wedding_date", 
  "ceremony_time", 
  "venue", 
  "venue_address", 
  "groom_name", 
  "bride_name",
  "description",
  "contact_email"
) VALUES (
  '2025-10-11T12:00:00Z',
  '12:00',
  'Stará Pošta, Kovalovice 109',
  'Kovalovice 109, 664 07 Kovalovice',
  'Zbyněk',
  'Marcela',
  'Srdečně Vás zveme na naši svatbu!',
  'marcelazbynek@gmail.com'
);
