CREATE TABLE `records` (
	`principal` text NOT NULL,
	`id` text NOT NULL,
	`version` text NOT NULL,
	`body` text NOT NULL,
	PRIMARY KEY(`principal`, `id`)
);
