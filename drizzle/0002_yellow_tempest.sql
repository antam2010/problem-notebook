CREATE TABLE `glossary` (
	`id` text NOT NULL,
	`owner` text NOT NULL,
	`word` text NOT NULL,
	`normalized` text NOT NULL,
	`definition` text NOT NULL,
	`revision` integer NOT NULL,
	PRIMARY KEY(`owner`, `id`)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `glossary_word_per_owner` ON `glossary` (`owner`,`normalized`);--> statement-breakpoint
ALTER TABLE `courses` ADD `content` text DEFAULT '[]' NOT NULL;