import { sqliteTable, text } from "drizzle-orm/sqlite-core";

// The non-excluded shows seen on the last successful search. A show that leaves
// the site is removed, so it alerts again if it comes back.
export const shows = sqliteTable("shows", {
  eventId: text("event_id").primaryKey(),
  eventName: text("event_name").notNull(),
});
