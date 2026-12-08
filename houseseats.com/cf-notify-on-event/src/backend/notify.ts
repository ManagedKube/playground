import { inArray } from "drizzle-orm";
import { getDb } from "../db";
import { shows as showsTable } from "../db/schema";
import type { Env } from "./env";
import { isExcluded } from "./exclude";
import { fetchShows, type Show } from "./houseseats";
import { sendToSlack } from "./slack";

// D1 allows 100 bound parameters per query.
const CHUNK = 40;

function chunks<T>(items: T[]): T[][] {
  return Array.from({ length: Math.ceil(items.length / CHUNK) }, (_, i) =>
    items.slice(i * CHUNK, (i + 1) * CHUNK),
  );
}

function createStore(d1: D1Database) {
  const db = getDb(d1);
  return { db, savedShows: db.select().from(showsTable).prepare() };
}

// Kept between runs while the isolate stays loaded, so the read query is built
// once instead of every minute.
const stores = new WeakMap<D1Database, ReturnType<typeof createStore>>();

function getStore(d1: D1Database) {
  let store = stores.get(d1);
  if (!store) {
    store = createStore(d1);
    stores.set(d1, store);
  }
  return store;
}

export async function notify(env: Env) {
  const { shows: found, ...page } = await fetchShows(env);

  // A failed login or an error page has no shows. Stop here so the saved state
  // survives and the next good search does not alert for everything again.
  if (found.length === 0) {
    throw new Error(`No shows found: ${JSON.stringify(page)}`);
  }

  const current = new Map<string, Show>(
    found.filter((show) => !isExcluded(show.name)).map((show) => [show.id, show]),
  );

  const { db, savedShows } = getStore(env.DB);
  const previous = new Set((await savedShows.all()).map((row) => row.eventId));

  const added = Array.from(current.values()).filter((show) => !previous.has(show.id));
  const removed = Array.from(previous).filter((id) => !current.has(id));

  // Send before saving: if Slack fails, the next run tries these shows again.
  if (added.length > 0) await sendToSlack(env, added);

  // Write only when something changed.
  const writes = [
    ...chunks(removed).map((ids) => db.delete(showsTable).where(inArray(showsTable.eventId, ids))),
    ...chunks(added).map((batch) =>
      db
        .insert(showsTable)
        .values(batch.map(({ id, name }) => ({ eventId: id, eventName: name })))
        .onConflictDoNothing(),
    ),
  ];
  const [first, ...rest] = writes;
  if (first) await db.batch([first, ...rest]);

  return { found: found.length, tracked: current.size, added: added.length, removed: removed.length };
}
