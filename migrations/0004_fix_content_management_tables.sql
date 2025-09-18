
-- Přidání chybějících tabulek pro content management

-- Music sections table (chyběla úplně)
CREATE TABLE IF NOT EXISTS "music_sections" (
	"id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"category" varchar NOT NULL,
	"title" text NOT NULL,
	"description" text NOT NULL,
	"is_active" boolean DEFAULT true,
	"order_index" integer DEFAULT 0 NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);

-- Oprava timeline_events tabulky - změna time sloupce na varchar
DO $$ 
BEGIN
    -- Pokud tabulka existuje, oprav typ sloupce time
    IF EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'timeline_events') THEN
        -- Pokud sloupec time má špatný typ, oprav ho
        IF EXISTS (
            SELECT FROM information_schema.columns 
            WHERE table_name = 'timeline_events' 
            AND column_name = 'time' 
            AND data_type != 'character varying'
        ) THEN
            ALTER TABLE timeline_events ALTER COLUMN time TYPE varchar USING time::varchar;
        END IF;
    END IF;
END $$;

-- Vložení výchozích dat pro music sections
INSERT INTO "music_sections" ("category", "title", "description", "is_active", "order_index") VALUES 
('ceremony', 'Hudba při obřadu', 'Slavnostní hudba pro svatební obřad', true, 1),
('reception', 'Hudba při hostině', 'Příjemná hudba na pozadí během hostiny', true, 2),
('evening_party', 'Večerní zábava', 'Taneční hudba pro večerní oslavu', true, 3)
ON CONFLICT DO NOTHING;

-- Přidání výchozích timeline událostí (pokud nejsou)
INSERT INTO "timeline_events" ("time", "title", "description", "location", "icon_name", "order_index") VALUES 
('10:00', 'Začátek obřadu', 'Oficiální zahájení svatebního obřadu', 'Hlavní sál', 'Clock', 1),
('11:00', 'Výměna prstenů', 'Symbolický okamžik výměny snubních prstenů', 'Hlavní sál', 'Heart', 2),
('11:30', 'Gratulace a focení', 'Přijímání gratulací od hostů a skupinové focení', 'Nádvoří', 'Camera', 3),
('13:00', 'Svatební hostina', 'Oslava s rodinou a přáteli', 'Restaurace', 'Utensils', 4),
('15:00', 'Krájení dortu', 'Tradiční krájení svatebního dortu', 'Restaurace', 'Cake', 5),
('16:00', 'První tanec', 'První tanec novomanželů jako manželé', 'Taneční parket', 'Music', 6),
('18:00', 'Zábava a tanec', 'Pokračování oslav s hudbou a tancem', 'Taneční parket', 'PartyPopper', 7)
ON CONFLICT DO NOTHING;

-- Přidání výchozích story milestones (pokud nejsou)
INSERT INTO "story_milestones" ("year", "title", "description", "location", "highlight", "icon_name", "order_index") VALUES 
('2019', 'První setkání', 'Poznali jsme se na společné oslavě přátel. Byl to osudový moment.', 'Praha', true, 'Heart', 1),
('2020', 'První rande', 'Naše první oficální rande proběhlo v útulné kavárně v centru Prahy.', 'Kavárna Louvre', false, 'Star', 2),
('2021', 'Společné bydlení', 'Udělali jsme velký krok a začali bydlet spolu.', 'Brno', false, 'MapPin', 3),
('2023', 'Zásnuby', 'V nádherném prostředí Krkonoš se Zbyněk zeptal té nejdůležitější otázky.', 'Sněžka', true, 'Sparkles', 4),
('2025', 'Svatba', 'Náš velký den je tady!', 'Kovalovice', true, 'Heart', 5)
ON CONFLICT DO NOTHING;
