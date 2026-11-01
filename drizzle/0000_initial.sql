CREATE TABLE `ingestion_run_repositories` (
	`run_id` text NOT NULL,
	`repository_id` integer NOT NULL,
	`matched_query` text NOT NULL,
	`discovered_at` text NOT NULL,
	PRIMARY KEY(`run_id`, `repository_id`),
	FOREIGN KEY (`run_id`) REFERENCES `ingestion_runs`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`repository_id`) REFERENCES `repositories`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `ingestion_runs` (
	`id` text PRIMARY KEY NOT NULL,
	`started_at` text NOT NULL,
	`completed_at` text,
	`status` text NOT NULL,
	`window_start` text NOT NULL,
	`window_end` text NOT NULL,
	`configuration` text NOT NULL,
	`stats` text NOT NULL,
	`error` text
);
--> statement-breakpoint
CREATE TABLE `repositories` (
	`id` integer PRIMARY KEY NOT NULL,
	`node_id` text NOT NULL,
	`owner` text NOT NULL,
	`name` text NOT NULL,
	`full_name` text NOT NULL,
	`html_url` text NOT NULL,
	`description` text,
	`language` text,
	`topics` text DEFAULT '[]' NOT NULL,
	`stargazers_count` integer DEFAULT 0 NOT NULL,
	`forks_count` integer DEFAULT 0 NOT NULL,
	`open_issues_count` integer DEFAULT 0 NOT NULL,
	`size_kb` integer DEFAULT 0 NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`pushed_at` text,
	`default_branch` text,
	`license_spdx` text,
	`readme_text` text,
	`readme_sha` text,
	`tree_sha` text,
	`tree_status` text DEFAULT 'pending' NOT NULL,
	`tree_truncated` integer DEFAULT false NOT NULL,
	`source_file_count` integer DEFAULT 0 NOT NULL,
	`config_file_count` integer DEFAULT 0 NOT NULL,
	`docs_file_count` integer DEFAULT 0 NOT NULL,
	`example_file_count` integer DEFAULT 0 NOT NULL,
	`test_file_count` integer DEFAULT 0 NOT NULL,
	`has_tests` integer DEFAULT false NOT NULL,
	`has_examples` integer DEFAULT false NOT NULL,
	`has_setup_instructions` integer DEFAULT false NOT NULL,
	`has_ci` integer DEFAULT false NOT NULL,
	`quality_score` integer DEFAULT 0 NOT NULL,
	`quality_reasons` text NOT NULL,
	`is_promising` integer DEFAULT false NOT NULL,
	`first_discovered_at` text NOT NULL,
	`last_discovered_at` text NOT NULL,
	`last_ingested_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `repositories_full_name_idx` ON `repositories` (`full_name`);--> statement-breakpoint
CREATE INDEX `repositories_created_at_idx` ON `repositories` (`created_at`);--> statement-breakpoint
CREATE INDEX `repositories_quality_idx` ON `repositories` (`quality_score`);--> statement-breakpoint
CREATE INDEX `repositories_language_idx` ON `repositories` (`language`);--> statement-breakpoint
CREATE INDEX `repositories_stars_idx` ON `repositories` (`stargazers_count`);--> statement-breakpoint
CREATE TABLE `repository_analyses` (
	`repository_id` integer PRIMARY KEY NOT NULL,
	`cache_key` text NOT NULL,
	`provider` text NOT NULL,
	`model` text NOT NULL,
	`prompt_version` text NOT NULL,
	`summary` text NOT NULL,
	`category` text NOT NULL,
	`tags` text NOT NULL,
	`analyzed_at` text NOT NULL,
	FOREIGN KEY (`repository_id`) REFERENCES `repositories`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `repository_analyses_cache_key_unique` ON `repository_analyses` (`cache_key`);--> statement-breakpoint
CREATE TABLE `repository_personal_state` (
	`repository_id` integer PRIMARY KEY NOT NULL,
	`bookmarked` integer DEFAULT false NOT NULL,
	`seen` integer DEFAULT false NOT NULL,
	`bookmarked_at` text,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`repository_id`) REFERENCES `repositories`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `saved_searches` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`definition` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `saved_searches_name_unique` ON `saved_searches` (`name`);--> statement-breakpoint
CREATE VIRTUAL TABLE `repository_search` USING fts5(
	`repository_id` UNINDEXED,
	`full_name`,
	`description`,
	`readme_text`,
	`summary`,
	`category`,
	`tags`
);