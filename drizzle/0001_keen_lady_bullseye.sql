CREATE TABLE `lottery_draws` (
	`id` int AUTO_INCREMENT NOT NULL,
	`drawNumber` varchar(20) NOT NULL,
	`drawDate` date NOT NULL,
	`red1` int NOT NULL,
	`red2` int NOT NULL,
	`red3` int NOT NULL,
	`red4` int NOT NULL,
	`red5` int NOT NULL,
	`red6` int NOT NULL,
	`blue` int NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `lottery_draws_id` PRIMARY KEY(`id`),
	CONSTRAINT `lottery_draws_drawNumber_unique` UNIQUE(`drawNumber`)
);
