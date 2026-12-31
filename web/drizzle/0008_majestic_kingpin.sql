ALTER TABLE `expense` ADD `sub` text;--> statement-breakpoint
ALTER TABLE `group` ADD `categories` text DEFAULT '[]' NOT NULL;--> statement-breakpoint
ALTER TABLE `recurring` ADD `sub` text;