CREATE TABLE "assistant_drafts" (
	"owner" text NOT NULL,
	"id" text NOT NULL,
	"state" text NOT NULL,
	"title" text NOT NULL,
	"status" text NOT NULL,
	"revision" integer NOT NULL,
	"updated_at" bigint NOT NULL,
	CONSTRAINT "assistant_drafts_owner_id_pk" PRIMARY KEY("owner","id")
);
--> statement-breakpoint
CREATE INDEX "assistant_drafts_owner_updated" ON "assistant_drafts" USING btree ("owner","updated_at");