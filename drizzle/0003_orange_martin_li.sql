CREATE TABLE `lottery_sync_settings` (
	`id` int NOT NULL,
	`scheduleCronTaskUid` varchar(65),
	`cronExpression` varchar(64) NOT NULL DEFAULT '0 30 14 * * 2,4,0',
	`enabled` int NOT NULL DEFAULT 1,
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `lottery_sync_settings_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE INDEX `lottery_sync_settings_task_uid_idx` ON `lottery_sync_settings` (`scheduleCronTaskUid`);