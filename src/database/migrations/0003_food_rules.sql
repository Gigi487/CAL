CREATE TABLE `food_rules` (
	`id` text PRIMARY KEY NOT NULL,
	`kind` text NOT NULL,
	`food_id` text NOT NULL,
	`word` text DEFAULT '' NOT NULL,
	`written` text,
	`quantity` real,
	`created_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	FOREIGN KEY (`food_id`) REFERENCES `foods`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `food_rules_kind_word_food_idx` ON `food_rules` (`kind`,`word`,`food_id`);--> statement-breakpoint
CREATE INDEX `food_rules_food_idx` ON `food_rules` (`food_id`);