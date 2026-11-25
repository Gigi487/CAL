CREATE TABLE `assistant_messages` (
	`id` text PRIMARY KEY NOT NULL,
	`role` text NOT NULL,
	`content` text NOT NULL,
	`created_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL
);
--> statement-breakpoint
CREATE INDEX `assistant_messages_created_idx` ON `assistant_messages` (`created_at`);--> statement-breakpoint
CREATE TABLE `daily_summaries` (
	`date` text PRIMARY KEY NOT NULL,
	`energy_kcal` real DEFAULT 0 NOT NULL,
	`protein` real DEFAULT 0 NOT NULL,
	`carbs` real DEFAULT 0 NOT NULL,
	`fat` real DEFAULT 0 NOT NULL,
	`fiber` real DEFAULT 0 NOT NULL,
	`sugars` real DEFAULT 0 NOT NULL,
	`saturated_fat` real DEFAULT 0 NOT NULL,
	`salt` real DEFAULT 0 NOT NULL,
	`water_ml` real DEFAULT 0 NOT NULL,
	`entry_count` integer DEFAULT 0 NOT NULL,
	`updated_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL
);
--> statement-breakpoint
CREATE TABLE `deleted_records` (
	`id` text PRIMARY KEY NOT NULL,
	`table_name` text NOT NULL,
	`record_id` text NOT NULL,
	`deleted_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL
);
--> statement-breakpoint
CREATE INDEX `deleted_records_deleted_idx` ON `deleted_records` (`deleted_at`);--> statement-breakpoint
CREATE TABLE `external_cache` (
	`key` text PRIMARY KEY NOT NULL,
	`source` text NOT NULL,
	`payload` text NOT NULL,
	`fetched_at` integer NOT NULL,
	`expires_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `external_cache_expires_idx` ON `external_cache` (`expires_at`);--> statement-breakpoint
CREATE TABLE `favorite_foods` (
	`food_id` text PRIMARY KEY NOT NULL,
	`created_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	FOREIGN KEY (`food_id`) REFERENCES `foods`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `food_barcodes` (
	`barcode` text PRIMARY KEY NOT NULL,
	`food_id` text NOT NULL,
	`format` text,
	`created_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	FOREIGN KEY (`food_id`) REFERENCES `foods`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `food_barcodes_food_idx` ON `food_barcodes` (`food_id`);--> statement-breakpoint
CREATE TABLE `food_images` (
	`id` text PRIMARY KEY NOT NULL,
	`food_id` text,
	`uri` text NOT NULL,
	`kind` text NOT NULL,
	`created_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	FOREIGN KEY (`food_id`) REFERENCES `foods`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `food_images_food_idx` ON `food_images` (`food_id`);--> statement-breakpoint
CREATE INDEX `food_images_created_idx` ON `food_images` (`created_at`);--> statement-breakpoint
CREATE TABLE `food_nutrition` (
	`food_id` text PRIMARY KEY NOT NULL,
	`basis` text DEFAULT '100g' NOT NULL,
	`energy_kcal` real,
	`energy_kj` real,
	`protein` real,
	`carbs` real,
	`sugars` real,
	`fat` real,
	`saturated_fat` real,
	`fiber` real,
	`salt` real,
	`sodium` real,
	`cholesterol` real,
	`value_sources` text,
	`updated_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	FOREIGN KEY (`food_id`) REFERENCES `foods`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `food_portions` (
	`id` text PRIMARY KEY NOT NULL,
	`food_id` text NOT NULL,
	`label` text NOT NULL,
	`amount` real NOT NULL,
	`created_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	FOREIGN KEY (`food_id`) REFERENCES `foods`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `food_portions_food_idx` ON `food_portions` (`food_id`);--> statement-breakpoint
CREATE TABLE `food_usage` (
	`food_id` text PRIMARY KEY NOT NULL,
	`use_count` integer DEFAULT 0 NOT NULL,
	`last_used_at` integer NOT NULL,
	`last_amount` real,
	`last_unit` text,
	`last_meal_type` text,
	FOREIGN KEY (`food_id`) REFERENCES `foods`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `food_usage_last_idx` ON `food_usage` (`last_used_at`);--> statement-breakpoint
CREATE INDEX `food_usage_count_idx` ON `food_usage` (`use_count`);--> statement-breakpoint
CREATE TABLE `foods` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`alt_name` text,
	`brand` text,
	`category` text DEFAULT 'other' NOT NULL,
	`description` text,
	`reference_amount` real DEFAULT 100 NOT NULL,
	`reference_unit` text DEFAULT 'g' NOT NULL,
	`serving_size` real,
	`serving_unit` text,
	`serving_label` text,
	`package_size` real,
	`piece_weight` real,
	`density` real,
	`ingredients_text` text,
	`allergens` text,
	`additives` text,
	`image_uri` text,
	`source` text NOT NULL,
	`source_ref` text,
	`is_verified` integer DEFAULT false NOT NULL,
	`is_estimated` integer DEFAULT false NOT NULL,
	`is_user_created` integer DEFAULT false NOT NULL,
	`search_text` text DEFAULT '' NOT NULL,
	`recipe_id` text,
	`created_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL
);
--> statement-breakpoint
CREATE INDEX `foods_search_idx` ON `foods` (`search_text`);--> statement-breakpoint
CREATE INDEX `foods_category_idx` ON `foods` (`category`);--> statement-breakpoint
CREATE UNIQUE INDEX `foods_source_ref_idx` ON `foods` (`source`,`source_ref`);--> statement-breakpoint
CREATE INDEX `foods_recipe_idx` ON `foods` (`recipe_id`);--> statement-breakpoint
CREATE TABLE `meal_entries` (
	`id` text PRIMARY KEY NOT NULL,
	`meal_id` text NOT NULL,
	`food_id` text,
	`recipe_id` text,
	`name` text NOT NULL,
	`brand` text,
	`amount` real NOT NULL,
	`unit` text NOT NULL,
	`base_quantity` real NOT NULL,
	`per100` text NOT NULL,
	`basis` text DEFAULT '100g' NOT NULL,
	`portion_context` text,
	`energy_kcal` real,
	`energy_kj` real,
	`protein` real,
	`carbs` real,
	`sugars` real,
	`fat` real,
	`saturated_fat` real,
	`fiber` real,
	`salt` real,
	`sodium` real,
	`cholesterol` real,
	`data_source` text NOT NULL,
	`value_sources` text,
	`is_estimated` integer DEFAULT false NOT NULL,
	`confidence` real,
	`photo_uri` text,
	`time` text,
	`notes` text,
	`position` integer DEFAULT 0 NOT NULL,
	`created_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	FOREIGN KEY (`meal_id`) REFERENCES `meals`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`food_id`) REFERENCES `foods`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `meal_entries_meal_idx` ON `meal_entries` (`meal_id`);--> statement-breakpoint
CREATE INDEX `meal_entries_food_idx` ON `meal_entries` (`food_id`);--> statement-breakpoint
CREATE INDEX `meal_entries_created_idx` ON `meal_entries` (`created_at`);--> statement-breakpoint
CREATE TABLE `meal_template_items` (
	`id` text PRIMARY KEY NOT NULL,
	`template_id` text NOT NULL,
	`food_id` text,
	`recipe_id` text,
	`name` text NOT NULL,
	`brand` text,
	`amount` real NOT NULL,
	`unit` text NOT NULL,
	`base_quantity` real NOT NULL,
	`per100` text NOT NULL,
	`basis` text DEFAULT '100g' NOT NULL,
	`portion_context` text,
	`data_source` text NOT NULL,
	`value_sources` text,
	`is_estimated` integer DEFAULT false NOT NULL,
	`energy_kcal_cache` real,
	`position` integer DEFAULT 0 NOT NULL,
	FOREIGN KEY (`template_id`) REFERENCES `meal_templates`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`food_id`) REFERENCES `foods`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `meal_template_items_template_idx` ON `meal_template_items` (`template_id`);--> statement-breakpoint
CREATE TABLE `meal_templates` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`meal_type` text,
	`use_count` integer DEFAULT 0 NOT NULL,
	`last_used_at` integer,
	`created_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL
);
--> statement-breakpoint
CREATE TABLE `meals` (
	`id` text PRIMARY KEY NOT NULL,
	`date` text NOT NULL,
	`type` text NOT NULL,
	`time` text,
	`notes` text,
	`photo_uri` text,
	`rating` integer,
	`hunger_before` integer,
	`fullness_after` integer,
	`created_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `meals_date_type_idx` ON `meals` (`date`,`type`);--> statement-breakpoint
CREATE INDEX `meals_date_idx` ON `meals` (`date`);--> statement-breakpoint
CREATE TABLE `nutrition_goals` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`effective_from` text NOT NULL,
	`calories` real NOT NULL,
	`protein` real NOT NULL,
	`carbs` real NOT NULL,
	`fat` real NOT NULL,
	`fiber` real NOT NULL,
	`water_ml` real NOT NULL,
	`created_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `nutrition_goals_user_from_idx` ON `nutrition_goals` (`user_id`,`effective_from`);--> statement-breakpoint
CREATE TABLE `recipe_ingredients` (
	`id` text PRIMARY KEY NOT NULL,
	`recipe_id` text NOT NULL,
	`food_id` text,
	`name` text NOT NULL,
	`amount` real NOT NULL,
	`unit` text NOT NULL,
	`base_quantity` real NOT NULL,
	`per100` text NOT NULL,
	`basis` text DEFAULT '100g' NOT NULL,
	`portion_context` text,
	`position` integer DEFAULT 0 NOT NULL,
	FOREIGN KEY (`recipe_id`) REFERENCES `recipes`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`food_id`) REFERENCES `foods`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `recipe_ingredients_recipe_idx` ON `recipe_ingredients` (`recipe_id`);--> statement-breakpoint
CREATE TABLE `recipes` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`servings` real DEFAULT 1 NOT NULL,
	`final_weight_g` real,
	`instructions` text,
	`photo_uri` text,
	`notes` text,
	`food_id` text,
	`created_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	FOREIGN KEY (`food_id`) REFERENCES `foods`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE TABLE `sync_meta` (
	`key` text PRIMARY KEY NOT NULL,
	`value` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `user_settings` (
	`user_id` text PRIMARY KEY NOT NULL,
	`language` text DEFAULT 'system' NOT NULL,
	`theme` text DEFAULT 'dark' NOT NULL,
	`weight_unit` text DEFAULT 'kg' NOT NULL,
	`energy_unit` text DEFAULT 'kcal' NOT NULL,
	`ai_provider` text,
	`ai_model` text,
	`ocr_provider` text,
	`save_food_photos` integer DEFAULT true NOT NULL,
	`notifications` text,
	`goal_profile` text,
	`onboarded` integer DEFAULT false NOT NULL,
	`created_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `users` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text DEFAULT '' NOT NULL,
	`avatar_uri` text,
	`created_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL
);
--> statement-breakpoint
CREATE TABLE `water_entries` (
	`id` text PRIMARY KEY NOT NULL,
	`date` text NOT NULL,
	`time` text,
	`amount_ml` real NOT NULL,
	`created_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL
);
--> statement-breakpoint
CREATE INDEX `water_entries_date_idx` ON `water_entries` (`date`);--> statement-breakpoint
CREATE TABLE `weight_entries` (
	`id` text PRIMARY KEY NOT NULL,
	`date` text NOT NULL,
	`time` text,
	`weight_kg` real NOT NULL,
	`notes` text,
	`created_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL
);
--> statement-breakpoint
CREATE INDEX `weight_entries_date_idx` ON `weight_entries` (`date`);