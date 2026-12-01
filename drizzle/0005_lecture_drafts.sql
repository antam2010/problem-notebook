CREATE TABLE `lecture_drafts` (
	`owner` text NOT NULL,
	`id` text NOT NULL,
	`slot` integer NOT NULL,
	`version` integer NOT NULL,
	`revision` integer,
	`updated` integer NOT NULL,
	`title` text NOT NULL,
	`payload` text NOT NULL,
	PRIMARY KEY(`owner`, `id`, `slot`)
);

--> statement-breakpoint
CREATE TRIGGER lecture_checkpoint_insert AFTER INSERT ON lecture_drafts WHEN NEW.slot=0 BEGIN
INSERT INTO lecture_drafts (owner,id,slot,version,revision,updated,title,payload)
 SELECT NEW.owner, NEW.id, 1 + COALESCE((SELECT slot FROM lecture_drafts WHERE owner=NEW.owner AND id=NEW.id AND slot>0 ORDER BY updated DESC LIMIT 1),0) % 5,
 NEW.version,NEW.revision,NEW.updated,NEW.title,NEW.payload
 WHERE NOT EXISTS (SELECT 1 FROM lecture_drafts WHERE owner=NEW.owner AND id=NEW.id AND slot>0 AND updated>NEW.updated-300000)
 ON CONFLICT(owner,id,slot) DO UPDATE SET version=excluded.version,revision=excluded.revision,updated=excluded.updated,title=excluded.title,payload=excluded.payload;
END;

--> statement-breakpoint
CREATE TRIGGER lecture_checkpoint_update AFTER UPDATE ON lecture_drafts WHEN NEW.slot=0 BEGIN
INSERT INTO lecture_drafts (owner,id,slot,version,revision,updated,title,payload)
 SELECT NEW.owner, NEW.id, 1 + COALESCE((SELECT slot FROM lecture_drafts WHERE owner=NEW.owner AND id=NEW.id AND slot>0 ORDER BY updated DESC LIMIT 1),0) % 5,
 NEW.version,NEW.revision,NEW.updated,NEW.title,NEW.payload
 WHERE NOT EXISTS (SELECT 1 FROM lecture_drafts WHERE owner=NEW.owner AND id=NEW.id AND slot>0 AND updated>NEW.updated-300000)
 ON CONFLICT(owner,id,slot) DO UPDATE SET version=excluded.version,revision=excluded.revision,updated=excluded.updated,title=excluded.title,payload=excluded.payload;
END;
--> statement-breakpoint
CREATE TRIGGER delete_lecture_drafts AFTER DELETE ON courses BEGIN
 DELETE FROM lecture_drafts WHERE owner=OLD.owner AND id=OLD.id;
END;
