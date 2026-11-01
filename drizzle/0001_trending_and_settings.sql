CREATE TABLE `app_settings` (
	`key` text PRIMARY KEY NOT NULL,
	`value` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `trending_snapshots` (
	`run_id` text NOT NULL,
	`repository_id` integer NOT NULL,
	`section` text NOT NULL,
	`stars` integer NOT NULL,
	`growth_stars` integer DEFAULT 0 NOT NULL,
	`captured_at` text NOT NULL,
	PRIMARY KEY(`run_id`, `repository_id`, `section`),
	FOREIGN KEY (`run_id`) REFERENCES `ingestion_runs`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`repository_id`) REFERENCES `repositories`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `trending_snapshots_section_idx` ON `trending_snapshots` (`section`);--> statement-breakpoint
ALTER TABLE `repositories` ADD `is_discovery` integer DEFAULT true NOT NULL;