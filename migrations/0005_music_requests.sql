
-- Přidání tabulky pro hudební přání od uživatelů

CREATE TABLE IF NOT EXISTS "music_requests" (
	"id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"song_title" text NOT NULL,
	"artist" text,
	"requester_name" text,
	"message" text,
	"is_approved" boolean DEFAULT false,
	"created_at" timestamp DEFAULT now() NOT NULL
);
