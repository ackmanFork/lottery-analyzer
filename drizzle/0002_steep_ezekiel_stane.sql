CREATE TABLE `lottery_sync_runs` (
	`id` int AUTO_INCREMENT NOT NULL,
	`mode` enum('full','incremental') NOT NULL,
	`trigger` enum('manual','scheduled','system') NOT NULL,
	`status` enum('running','success','partial','failed') NOT NULL DEFAULT 'running',
	`source` varchar(32),
	`sourceLabel` varchar(128),
	`fetchedCount` int NOT NULL DEFAULT 0,
	`validCount` int NOT NULL DEFAULT 0,
	`insertedCount` int NOT NULL DEFAULT 0,
	`updatedCount` int NOT NULL DEFAULT 0,
	`unchangedCount` int NOT NULL DEFAULT 0,
	`invalidCount` int NOT NULL DEFAULT 0,
	`conflictCount` int NOT NULL DEFAULT 0,
	`qualityScoreTenths` int,
	`errorSummary` text,
	`startedAt` timestamp NOT NULL DEFAULT (now()),
	`completedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `lottery_sync_runs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `lottery_draws` ADD `source` varchar(32) DEFAULT 'manual' NOT NULL;--> statement-breakpoint
ALTER TABLE `lottery_draws` ADD `sourceUpdatedAt` timestamp DEFAULT (now()) NOT NULL;