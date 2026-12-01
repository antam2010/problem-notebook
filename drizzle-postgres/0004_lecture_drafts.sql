CREATE TABLE "lecture_drafts" (
	"owner" text NOT NULL,
	"id" text NOT NULL,
	"slot" integer NOT NULL,
	"version" integer NOT NULL,
	"revision" integer,
	"updated" bigint NOT NULL,
	"title" text NOT NULL,
	"payload" text NOT NULL,
	CONSTRAINT "lecture_drafts_owner_id_slot_pk" PRIMARY KEY("owner","id","slot")
);

--> statement-breakpoint
CREATE FUNCTION lecture_checkpoint() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN
INSERT INTO lecture_drafts (owner,id,slot,version,revision,updated,title,payload)
 SELECT NEW.owner, NEW.id, 1 + COALESCE((SELECT slot FROM lecture_drafts WHERE owner=NEW.owner AND id=NEW.id AND slot>0 ORDER BY updated DESC LIMIT 1),0) % 5,
 NEW.version,NEW.revision,NEW.updated,NEW.title,NEW.payload
 WHERE NOT EXISTS (SELECT 1 FROM lecture_drafts WHERE owner=NEW.owner AND id=NEW.id AND slot>0 AND updated>NEW.updated-300000)
 ON CONFLICT(owner,id,slot) DO UPDATE SET version=excluded.version,revision=excluded.revision,updated=excluded.updated,title=excluded.title,payload=excluded.payload;
RETURN NEW; END; $$;
--> statement-breakpoint
CREATE TRIGGER lecture_checkpoint AFTER INSERT OR UPDATE ON lecture_drafts FOR EACH ROW WHEN (NEW.slot=0) EXECUTE FUNCTION lecture_checkpoint();
--> statement-breakpoint
CREATE FUNCTION delete_lecture_drafts() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN
 DELETE FROM lecture_drafts WHERE owner=OLD.owner AND id=OLD.id;
 RETURN OLD; END; $$;
--> statement-breakpoint
CREATE TRIGGER delete_lecture_drafts AFTER DELETE ON courses FOR EACH ROW EXECUTE FUNCTION delete_lecture_drafts();
