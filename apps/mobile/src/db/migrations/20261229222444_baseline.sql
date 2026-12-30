CREATE TABLE `entries` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`local_date` text NOT NULL,
	`slot` text NOT NULL,
	`title` text NOT NULL,
	`consumed_at` integer NOT NULL,
	`method` text NOT NULL,
	`source_text` text,
	`source_image_uris` text DEFAULT '[]' NOT NULL,
	`parse_log_id` text,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	CONSTRAINT "entries_method_check" CHECK("entries"."method" in ('pick', 'parse')),
	CONSTRAINT "entries_slot_check" CHECK("entries"."slot" in ('breakfast', 'mid_morning', 'lunch', 'mid_afternoon', 'dinner', 'late_evening'))
);
--> statement-breakpoint
CREATE INDEX `entries_user_local_date_idx` ON `entries` (`user_id`,`local_date`);--> statement-breakpoint
CREATE INDEX `entries_user_consumed_at_idx` ON `entries` (`user_id`,`consumed_at`);--> statement-breakpoint
CREATE TABLE `entry_products` (
	`id` text PRIMARY KEY NOT NULL,
	`entry_id` text NOT NULL,
	`product_id` text NOT NULL,
	`product_revision` integer NOT NULL,
	`product_name` text NOT NULL,
	`amount_grams` real NOT NULL,
	`calories_kcal` real NOT NULL,
	`protein_grams` real NOT NULL,
	`carbohydrate_grams` real NOT NULL,
	`fat_grams` real NOT NULL,
	`sort_order` integer NOT NULL,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`entry_id`) REFERENCES `entries`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON UPDATE no action ON DELETE restrict,
	CONSTRAINT "entry_products_revision_check" CHECK("entry_products"."product_revision" > 0),
	CONSTRAINT "entry_products_amount_check" CHECK("entry_products"."amount_grams" > 0),
	CONSTRAINT "entry_products_sort_order_check" CHECK("entry_products"."sort_order" >= 0),
	CONSTRAINT "entry_products_nutrition_non_negative_check" CHECK("entry_products"."calories_kcal" >= 0 and "entry_products"."protein_grams" >= 0 and "entry_products"."carbohydrate_grams" >= 0 and "entry_products"."fat_grams" >= 0)
);
--> statement-breakpoint
CREATE INDEX `entry_products_entry_order_idx` ON `entry_products` (`entry_id`,`sort_order`);--> statement-breakpoint
CREATE INDEX `entry_products_product_id_idx` ON `entry_products` (`product_id`);--> statement-breakpoint
CREATE TABLE `nutrition_targets` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`effective_from` integer NOT NULL,
	`calories` real NOT NULL,
	`protein` real NOT NULL,
	`carbohydrate` real NOT NULL,
	`fat` real NOT NULL,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	CONSTRAINT "nutrition_targets_non_negative_check" CHECK("nutrition_targets"."calories" >= 0 and "nutrition_targets"."protein" >= 0 and "nutrition_targets"."carbohydrate" >= 0 and "nutrition_targets"."fat" >= 0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `nutrition_targets_user_from_uidx` ON `nutrition_targets` (`user_id`,`effective_from`);--> statement-breakpoint
CREATE TABLE `product_events` (
	`id` text PRIMARY KEY NOT NULL,
	`product_id` text NOT NULL,
	`action` text NOT NULL,
	`source_text` text,
	`method` text DEFAULT 'manual' NOT NULL,
	`revision` integer NOT NULL,
	`occurred_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "product_events_revision_check" CHECK("product_events"."revision" > 0),
	CONSTRAINT "product_events_action_check" CHECK("product_events"."action" in ('created', 'updated', 'verified', 'merged')),
	CONSTRAINT "product_events_method_check" CHECK("product_events"."method" in ('manual', 'parse', 'barcode_scan', 'open_food_facts_search'))
);
--> statement-breakpoint
CREATE INDEX `product_events_product_occurred_at_idx` ON `product_events` (`product_id`,`occurred_at`);--> statement-breakpoint
CREATE TABLE `products` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`name` text NOT NULL,
	`brand` text,
	`barcode` text,
	`ingredients` text,
	`tags` text DEFAULT '[]' NOT NULL,
	`calories_kcal_per_100g` real NOT NULL,
	`protein_grams_per_100g` real NOT NULL,
	`carbohydrate_grams_per_100g` real NOT NULL,
	`fat_grams_per_100g` real NOT NULL,
	`revision` integer DEFAULT 1 NOT NULL,
	`method` text NOT NULL,
	`label_confirmed_at` integer,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`archived_at` integer,
	CONSTRAINT "products_revision_check" CHECK("products"."revision" > 0),
	CONSTRAINT "products_nutrition_non_negative_check" CHECK("products"."calories_kcal_per_100g" >= 0 and "products"."protein_grams_per_100g" >= 0 and "products"."carbohydrate_grams_per_100g" >= 0 and "products"."fat_grams_per_100g" >= 0),
	CONSTRAINT "products_method_check" CHECK("products"."method" in ('manual', 'parse'))
);
--> statement-breakpoint
CREATE INDEX `products_user_id_name_idx` ON `products` (`user_id`,`name`);--> statement-breakpoint
CREATE INDEX `products_user_id_barcode_idx` ON `products` (`user_id`,`barcode`);