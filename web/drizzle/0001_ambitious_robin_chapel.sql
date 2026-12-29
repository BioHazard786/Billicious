CREATE TABLE `ai_usage` (
	`user_id` text NOT NULL,
	`day` text NOT NULL,
	`count` integer NOT NULL,
	PRIMARY KEY(`user_id`, `day`)
);
--> statement-breakpoint
CREATE TABLE `expense` (
	`id` text PRIMARY KEY NOT NULL,
	`group_id` text NOT NULL,
	`date` text NOT NULL,
	`kind` text NOT NULL,
	`title` text NOT NULL,
	`category` text NOT NULL,
	`notes` text NOT NULL,
	`currency` text NOT NULL,
	`amount` integer NOT NULL,
	`group_amount` integer NOT NULL,
	`split_mode` text NOT NULL,
	`paid` text NOT NULL,
	`owed` text NOT NULL,
	`weights` text,
	`items` text,
	`created_by` text NOT NULL,
	`updated_by` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`last_op_id` text NOT NULL,
	`seq` integer NOT NULL,
	`deleted_at` integer,
	FOREIGN KEY (`group_id`) REFERENCES `group`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `expense_group_seq_idx` ON `expense` (`group_id`,`seq`);--> statement-breakpoint
CREATE TABLE `group` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`currency` text NOT NULL,
	`simplify` integer NOT NULL,
	`direct` integer NOT NULL,
	`owner_id` text NOT NULL,
	`invite_token` text NOT NULL,
	`seq` integer NOT NULL,
	`created_at` integer NOT NULL,
	`deleted_at` integer,
	FOREIGN KEY (`owner_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `group_invite_token_unique` ON `group` (`invite_token`);--> statement-breakpoint
CREATE TABLE `member` (
	`id` text PRIMARY KEY NOT NULL,
	`group_id` text NOT NULL,
	`name` text NOT NULL,
	`user_id` text,
	`left_at` integer,
	FOREIGN KEY (`group_id`) REFERENCES `group`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `member_group_idx` ON `member` (`group_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `member_user_group_idx` ON `member` (`user_id`,`group_id`);--> statement-breakpoint
CREATE TABLE `rate` (
	`date` text PRIMARY KEY NOT NULL,
	`rates` text NOT NULL,
	`fetched_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `recurring` (
	`id` text PRIMARY KEY NOT NULL,
	`group_id` text NOT NULL,
	`frequency` text NOT NULL,
	`start_date` text NOT NULL,
	`next_date` text NOT NULL,
	`kind` text NOT NULL,
	`title` text NOT NULL,
	`category` text NOT NULL,
	`notes` text NOT NULL,
	`currency` text NOT NULL,
	`amount` integer NOT NULL,
	`group_amount` integer NOT NULL,
	`split_mode` text NOT NULL,
	`paid` text NOT NULL,
	`owed` text NOT NULL,
	`weights` text,
	`items` text,
	`created_by` text NOT NULL,
	`updated_by` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`last_op_id` text NOT NULL,
	`seq` integer NOT NULL,
	`deleted_at` integer,
	FOREIGN KEY (`group_id`) REFERENCES `group`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `recurring_group_seq_idx` ON `recurring` (`group_id`,`seq`);--> statement-breakpoint
CREATE INDEX `recurring_next_idx` ON `recurring` (`next_date`);