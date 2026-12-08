import { and, asc, eq, lt } from "drizzle-orm";
import { getDb } from "../db";
import { searches } from "../db/schema";
import type { Env } from "./env";
import { channelFor, LISTS } from "./items";
import { search, searchUrl } from "./nellis";
import { sendToSlack } from "./slack";
import { pacificTime } from "./time";

const START_HOUR = 4;
const LAST_HOUR = 5;
// From 5:55 stop searching and report whatever is left.
const CLOSING_MINUTE = 55;
const MAX_ATTEMPTS = 3;
const KEEP_DAYS = 14;
// D1 allows 100 bound parameters per query; a row binds up to 8.
const CHUNK = 12;

type Db = ReturnType<typeof getDb>;
type Search = typeof searches.$inferSelect;

// Called every minute. Does at most one search, or the end-of-day report.
export async function run(env: Env, now: number): Promise<void> {
  const { date, hour, minute } = pacificTime(now);
  if (hour < START_HOUR || hour > LAST_HOUR) return;

  const db = getDb(env.DB);
  await ensureQueue(db, date, now);

  if (hour < LAST_HOUR || minute < CLOSING_MINUTE) {
    // Fewest attempts first, so a failed search goes to the back of the queue.
    const [next] = await db
      .select()
      .from(searches)
      .where(
        and(
          eq(searches.runDate, date),
          eq(searches.done, false),
          lt(searches.attempts, MAX_ATTEMPTS),
        ),
      )
      .orderBy(asc(searches.attempts), asc(searches.position))
      .limit(1);
    if (next) return searchOne(env, db, next);
  }

  await report(env, db, date);
}

// Builds the day's queue on its first run.
async function ensureQueue(db: Db, date: string, now: number): Promise<void> {
  const [existing] = await db.select().from(searches).where(eq(searches.runDate, date)).limit(1);
  if (existing) return;

  const rows = LISTS.flatMap(({ owner, items }) =>
    items.map((item) => ({ runDate: date, owner, item })),
  ).map((row, position) => ({ ...row, position }));

  const oldest = pacificTime(now - KEEP_DAYS * 86_400_000).date;
  const inserts = [];
  for (let i = 0; i < rows.length; i += CHUNK) {
    inserts.push(db.insert(searches).values(rows.slice(i, i + CHUNK)).onConflictDoNothing());
  }
  // One transaction, so a queue is never left half built.
  await db.batch([db.delete(searches).where(lt(searches.runDate, oldest)), ...inserts]);
}

function sameSearch({ runDate, owner, item }: Search) {
  return and(eq(searches.runDate, runDate), eq(searches.owner, owner), eq(searches.item, item));
}

async function searchOne(env: Env, db: Db, row: Search): Promise<void> {
  const { owner, item } = row;
  const attempts = row.attempts + 1;
  // Count the attempt first, so a run that dies cannot retry it forever.
  await db.update(searches).set({ attempts }).where(sameSearch(row));

  const result = await search(item);
  const line = JSON.stringify({ owner, item, attempts, ...result });
  // Throwing marks the invocation as failed in the Cloudflare dashboard.
  if (result.count === null) throw new Error(`Search failed: ${line}`);

  // Send before marking done: if Slack fails, this search is tried again.
  if (result.count > 0) {
    await sendToSlack(
      env,
      channelFor(env, owner),
      `Search with more than one item available: ${item}\nLink: ${searchUrl(item)}`,
    );
  }

  await db.update(searches).set({ done: true, count: result.count }).where(sameSearch(row));
  console.log(`Search done: ${line}`);
}

// Tells each person which of their searches never succeeded today.
async function report(env: Env, db: Db, date: string): Promise<void> {
  const missed = await db
    .select()
    .from(searches)
    .where(
      and(eq(searches.runDate, date), eq(searches.done, false), eq(searches.reported, false)),
    )
    .orderBy(asc(searches.position));

  for (const owner of new Set(missed.map((row) => row.owner))) {
    const links = missed
      .filter((row) => row.owner === owner)
      .map((row) => `${row.item}: ${searchUrl(row.item)}`);
    await sendToSlack(
      env,
      channelFor(env, owner),
      `Nellis could not check these searches today:\n${links.join("\n")}`,
    );
    await db
      .update(searches)
      .set({ reported: true })
      .where(and(eq(searches.runDate, date), eq(searches.owner, owner), eq(searches.done, false)));
    console.log(`Reported ${links.length} unchecked search(es) to ${owner}`);
  }
}
