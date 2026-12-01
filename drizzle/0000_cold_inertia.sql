CREATE TABLE `notes` (
	`id` text NOT NULL,
	`owner` text NOT NULL,
	`title` text NOT NULL,
	`subject` text NOT NULL,
	`problem` text NOT NULL,
	`solution` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`revision` integer NOT NULL,
	PRIMARY KEY(`owner`, `id`)
);
--> statement-breakpoint
CREATE INDEX `notes_owner_updated` ON `notes` (`owner`,`updated_at`);