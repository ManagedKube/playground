import { integer, primaryKey, sqliteTable, text } from "drizzle-orm/sqlite-core";

// One row per search per day: the day's queue and its results.
export const searches = sqliteTable(
  "searches",
  {
    runDate: text("run_date").notNull(), // Pacific date, YYYY-MM-DD
    owner: text("owner").notNull(),
    item: text("item").notNull(),
    position: integer("position").notNull(),
    attempts: integer("attempts").notNull().default(0),
    done: integer("done", { mode: "boolean" }).notNull().default(false),
    count: integer("count"), // items found, once done
    reported: integer("reported", { mode: "boolean" }).notNull().default(false),
  },
  (table) => [primaryKey({ columns: [table.runDate, table.owner, table.item] })],
);
