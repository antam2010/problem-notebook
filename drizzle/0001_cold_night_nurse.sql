CREATE TABLE `courses` (
	`id` text NOT NULL,
	`owner` text NOT NULL,
	`title` text NOT NULL,
	`description` text NOT NULL,
	`revision` integer NOT NULL,
	PRIMARY KEY(`owner`, `id`)
);
--> statement-breakpoint
CREATE TABLE `exam_questions` (
	`owner` text NOT NULL,
	`exam_id` text NOT NULL,
	`note_id` text NOT NULL,
	`position` integer NOT NULL,
	PRIMARY KEY(`owner`, `exam_id`, `note_id`),
	FOREIGN KEY (`owner`,`exam_id`) REFERENCES `exams`(`owner`,`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`owner`,`note_id`) REFERENCES `notes`(`owner`,`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `exam_questions_position` ON `exam_questions` (`owner`,`exam_id`,`position`);--> statement-breakpoint
CREATE INDEX `exam_questions_note` ON `exam_questions` (`owner`,`note_id`);--> statement-breakpoint
CREATE TABLE `exams` (
	`id` text NOT NULL,
	`owner` text NOT NULL,
	`course_id` text,
	`title` text NOT NULL,
	`exam_date` text NOT NULL,
	`revision` integer NOT NULL,
	PRIMARY KEY(`owner`, `id`),
	FOREIGN KEY (`owner`,`course_id`) REFERENCES `courses`(`owner`,`id`) ON UPDATE no action ON DELETE restrict
);
--> statement-breakpoint
CREATE INDEX `exams_owner_date` ON `exams` (`owner`,`exam_date`);--> statement-breakpoint
CREATE INDEX `exams_owner_course` ON `exams` (`owner`,`course_id`);