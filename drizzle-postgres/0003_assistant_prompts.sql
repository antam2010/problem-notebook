CREATE TABLE "assistant_prompts" (
	"owner" text NOT NULL,
	"module_id" text NOT NULL,
	"prompt" text NOT NULL,
	CONSTRAINT "assistant_prompts_owner_module_id_pk" PRIMARY KEY("owner","module_id")
);
