
-- Story milestones table
CREATE TABLE IF NOT EXISTS "story_milestones" (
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

-- Wedding timeline events table
CREATE TABLE IF NOT EXISTS "timeline_events" (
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

-- Menu items table
CREATE TABLE IF NOT EXISTS "menu_items" (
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

-- Insert default story milestones
INSERT INTO "story_milestones" ("year", "title", "description", "location", "highlight", "icon_name", "order_index") VALUES 
('2019', 'První setkání', 'Poznali jsme se na společné oslavě přátel. Zbyněk byl ten, kdo se první osmělil a přišel si s Marcelou promluvit.', 'Praha', true, 'Heart', 1),
('2019', 'První rande', 'Naše první oficální rande proběhlo v útulné kavárně v centru Prahy.', 'Kavárna Louvre, Praha', false, 'Star', 2),
('2020', 'Začátek vztahu', 'Po několika měsících randění jsme se rozhodli, že chceme být spolu oficiálně.', null, false, 'Heart', 3),
('2021', 'Společné bydlení', 'Udělali jsme velký krok a začali bydlet spolu.', 'Brno', false, 'MapPin', 4),
('2022', 'Cestování světem', 'Společně jsme začali objevovat svět.', 'Evropa', false, 'Camera', 5),
('2024', 'Zásnuby', 'V nádherném prostředí Krkonoš, při západu slunce na Sněžce, se Zbyněk zeptal té nejdůležitější otázky.', 'Sněžka, Krkonoše', true, 'Sparkles', 6),
('2025', 'Přípravy svatby', 'Celé měsíce jsme plánovali náš velký den.', 'Kovalovice', false, 'Heart', 7);

-- Insert default timeline events
INSERT INTO "timeline_events" ("time", "title", "description", "location", "icon_name", "order_index") VALUES 
('11:30', 'Příchod hostů', 'Vítejte a připravte se na překrásný den', 'Hlavní vchod', 'Users', 1),
('12:00', 'Svatební obřad', 'Ano, řekněme si to navždy', 'Obřadní síň', 'Heart', 2),
('12:30', 'Focení', 'Zachyťme tyto krásné okamžiky', 'Zahrada', 'Camera', 3),
('14:00', 'Svatební hostina', 'Společné oslavy a občerstvení', 'Banketní sál', 'Users', 4),
('18:00', 'Večerní oslava', 'Tanec, hudba a zábava do rána', 'Taneční sál', 'Music', 5);

-- Insert default menu items
INSERT INTO "menu_items" ("category", "name", "description", "is_vegetarian", "order_index") VALUES 
('appetizer', 'Carpaccio z hovězího', 'S parmazánem a rukolou', false, 1),
('appetizer', 'Bruschetta', 'S rajčaty a bazalkou', true, 2),
('main', 'Pečená kachna', 'S červeným zelím a knedlíky', false, 1),
('main', 'Grilovaný losos', 'S dušenou zeleninou', false, 2),
('main', 'Vegetariánské rizoto', 'S houbami a parmazánem', true, 3),
('dessert', 'Svatební dort', 'Třípatrový dort s vanilkovým krémem', true, 1),
('dessert', 'Zmrzlinový pohár', 'S ovocem a šlehačkou', true, 2),
('drinks', 'Aperitiv', 'Prosecco, víno, nealko', false, 1),
('drinks', 'Moravská vína', 'Bílé a červené', false, 2),
('drinks', 'Pivo', 'Čepované světlé', false, 3),
('drinks', 'Nealkoholické nápoje', 'Limonády, džusy, voda', true, 4);
