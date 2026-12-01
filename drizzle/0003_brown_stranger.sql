ALTER TABLE `notes` ADD `answer` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `notes` ADD `blank_answers` text DEFAULT '[]' NOT NULL;