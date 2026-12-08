CREATE TABLE `searches` (
	`run_date` text NOT NULL,
	`owner` text NOT NULL,
	`item` text NOT NULL,
	`position` integer NOT NULL,
	`attempts` integer DEFAULT 0 NOT NULL,
	`done` integer DEFAULT false NOT NULL,
	`count` integer,
	`reported` integer DEFAULT false NOT NULL,
	PRIMARY KEY(`run_date`, `owner`, `item`)
);
