CREATE TABLE "courses" (
	"id" text NOT NULL,
	"owner" text NOT NULL,
	"title" text NOT NULL,
	"description" text NOT NULL,
	"content" text DEFAULT '[]' NOT NULL,
	"revision" integer NOT NULL,
	CONSTRAINT "courses_owner_id_pk" PRIMARY KEY("owner","id")
);
--> statement-breakpoint
CREATE TABLE "exam_questions" (
	"owner" text NOT NULL,
	"exam_id" text NOT NULL,
	"note_id" text NOT NULL,
	"position" integer NOT NULL,
	CONSTRAINT "exam_questions_owner_exam_id_note_id_pk" PRIMARY KEY("owner","exam_id","note_id")
);
--> statement-breakpoint
CREATE TABLE "exams" (
	"id" text NOT NULL,
	"owner" text NOT NULL,
	"course_id" text,
	"title" text NOT NULL,
	"exam_date" text NOT NULL,
	"revision" integer NOT NULL,
	CONSTRAINT "exams_owner_id_pk" PRIMARY KEY("owner","id")
);
--> statement-breakpoint
CREATE TABLE "glossary" (
	"id" text NOT NULL,
	"owner" text NOT NULL,
	"word" text NOT NULL,
	"normalized" text NOT NULL,
	"definition" text NOT NULL,
	"revision" integer NOT NULL,
	CONSTRAINT "glossary_owner_id_pk" PRIMARY KEY("owner","id")
);
--> statement-breakpoint
CREATE TABLE "notes" (
	"id" text NOT NULL,
	"owner" text NOT NULL,
	"title" text DEFAULT '' NOT NULL,
	"subject" text DEFAULT '' NOT NULL,
	"problem" text NOT NULL,
	"solution" text DEFAULT '' NOT NULL,
	"answer" text DEFAULT '' NOT NULL,
	"blank_answers" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"created_at" bigint NOT NULL,
	"updated_at" bigint NOT NULL,
	"revision" integer NOT NULL,
	CONSTRAINT "notes_owner_id_pk" PRIMARY KEY("owner","id")
);
--> statement-breakpoint
ALTER TABLE "exam_questions" ADD CONSTRAINT "exam_questions_owner_exam_id_exams_owner_id_fk" FOREIGN KEY ("owner","exam_id") REFERENCES "public"."exams"("owner","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "exam_questions" ADD CONSTRAINT "exam_questions_owner_note_id_notes_owner_id_fk" FOREIGN KEY ("owner","note_id") REFERENCES "public"."notes"("owner","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "exams" ADD CONSTRAINT "exams_owner_course_id_courses_owner_id_fk" FOREIGN KEY ("owner","course_id") REFERENCES "public"."courses"("owner","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "exam_questions_position" ON "exam_questions" USING btree ("owner","exam_id","position");--> statement-breakpoint
CREATE INDEX "exam_questions_note" ON "exam_questions" USING btree ("owner","note_id");--> statement-breakpoint
CREATE INDEX "exams_owner_date" ON "exams" USING btree ("owner","exam_date");--> statement-breakpoint
CREATE INDEX "exams_owner_course" ON "exams" USING btree ("owner","course_id");--> statement-breakpoint
CREATE UNIQUE INDEX "glossary_word_per_owner" ON "glossary" USING btree ("owner","normalized");--> statement-breakpoint
CREATE INDEX "notes_owner_updated" ON "notes" USING btree ("owner","updated_at");