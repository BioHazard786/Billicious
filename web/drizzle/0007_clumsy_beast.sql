ALTER TABLE `group` ADD `view_token` text;--> statement-breakpoint
ALTER TABLE `group` ADD `default_split` text;--> statement-breakpoint
ALTER TABLE `group` ADD `budget` text;--> statement-breakpoint
CREATE UNIQUE INDEX `group_view_token_unique` ON `group` (`view_token`);--> statement-breakpoint
ALTER TABLE `member` ADD `muted` integer DEFAULT false NOT NULL;