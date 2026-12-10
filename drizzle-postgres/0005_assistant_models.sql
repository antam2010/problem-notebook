CREATE TABLE "assistant_models" (
	"owner" text PRIMARY KEY NOT NULL,
	"allowed" text[] NOT NULL,
	"selected" text
);
--> statement-breakpoint
ALTER TABLE "assistant_models" ADD CONSTRAINT "assistant_models_owner_users_id_fk" FOREIGN KEY ("owner") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;