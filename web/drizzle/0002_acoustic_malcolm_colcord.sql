ALTER TABLE `user` ADD `username` text;--> statement-breakpoint
CREATE UNIQUE INDEX `user_username_unique` ON `user` (`username`);--> statement-breakpoint
ALTER TABLE `member` ADD `invited_user_id` text REFERENCES user(id);--> statement-breakpoint
ALTER TABLE `member` ADD `invited_by` text REFERENCES user(id);--> statement-breakpoint
ALTER TABLE `member` ADD `declined_at` integer;--> statement-breakpoint
CREATE INDEX `member_invited_idx` ON `member` (`invited_user_id`);--> statement-breakpoint
CREATE INDEX `member_invited_by_idx` ON `member` (`invited_by`);