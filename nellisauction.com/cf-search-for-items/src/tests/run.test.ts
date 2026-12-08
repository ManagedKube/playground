import { env } from "cloudflare:workers";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getDb } from "../db";
import { searches } from "../db/schema";
import { LISTS } from "../backend/items";
import { run } from "../backend/run";
import { pacificTime } from "../backend/time";

// 4:00 a.m. Pacific on a winter day.
const FOUR_AM = Date.parse("2026-12-08T12:00:00Z");
const MINUTE = 60_000;
const TOTAL = LISTS.reduce((sum, list) => sum + new Set<string>(list.items).size, 0);

let slack: { channel: string; text: string }[];
let searched: string[];

// Stands in for both nellisauction.com and Slack.
function fakeSites(page: (item: string) => string, slackOk = true) {
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
    const url = new URL(String(input));
    if (url.hostname === "slack.com") {
      slack.push(JSON.parse(String(init?.body)));
      return Response.json({ ok: slackOk, error: "nope" });
    }
    const item = url.searchParams.get("query") ?? "";
    searched.push(item);
    return new Response(page(item));
  });
}

const found = (count: number) => `<p>${count} items found for x</p>`;
const CAPTCHA = "<script>RecaptchaChallengePageUi</script>";
const rows = () => getDb(env.DB).select().from(searches);

beforeEach(async () => {
  slack = [];
  searched = [];
  await getDb(env.DB).delete(searches);
});
afterEach(() => vi.restoreAllMocks());

describe("pacificTime", () => {
  it("follows daylight saving", () => {
    expect(pacificTime(FOUR_AM)).toEqual({ date: "2026-12-08", hour: 4, minute: 0 });
    expect(pacificTime(Date.parse("2027-07-01T11:00:00Z")).hour).toBe(4);
  });
});

describe("run", () => {
  it("does nothing outside 4:00-5:59 Pacific", async () => {
    fakeSites(() => found(1));
    await run(env, FOUR_AM - MINUTE);
    await run(env, FOUR_AM + 120 * MINUTE);
    expect(searched).toEqual([]);
    expect(await rows()).toEqual([]);
  });

  it("queues every item and does one search per run", async () => {
    fakeSites(() => found(0));
    await run(env, FOUR_AM);
    await run(env, FOUR_AM + MINUTE);

    expect(searched).toEqual([LISTS[0].items[0], LISTS[1].items[0]]);
    expect(await rows()).toHaveLength(TOTAL);
    expect(slack).toEqual([]);
  });

  it("alerts the owner's channel when items are available", async () => {
    fakeSites(() => found(3));
    await run(env, FOUR_AM);

    expect(slack).toHaveLength(1);
    expect(slack[0].channel).toBe(env.SLACK_CHANNEL_GEO);
    expect(slack[0].text).toContain(`available: ${LISTS[0].items[0]}\nLink: https://`);
  });

  it("searches every item once and then stops", async () => {
    fakeSites(() => found(0));
    for (let i = 0; i < TOTAL + 3; i++) await run(env, FOUR_AM + i * MINUTE);

    expect(searched).toHaveLength(TOTAL);
    expect((await rows()).every((row) => row.done)).toBe(true);
    expect(slack).toEqual([]);
  });

  it("retries a blocked search last, three times, then reports it once", async () => {
    const blocked = LISTS[0].items[0];
    fakeSites((item) => (item === blocked ? CAPTCHA : found(0)));
    for (let i = 0; i < TOTAL + 6; i++) {
      await run(env, FOUR_AM + i * MINUTE).catch((error) => {
        expect(error.message).toContain("Search failed:");
      });
    }

    expect(searched.filter((item) => item === blocked)).toHaveLength(3);
    expect(searched.slice(-2)).toEqual([blocked, blocked]);
    expect(slack).toHaveLength(1);
    expect(slack[0].channel).toBe(env.SLACK_CHANNEL_GEO);
    expect(slack[0].text).toContain("could not check");
    expect(slack[0].text).toContain(blocked);
  });

  it("tries again when Slack fails", async () => {
    fakeSites(() => found(1), false);
    await expect(run(env, FOUR_AM)).rejects.toThrow("Slack message failed");

    const [first] = (await rows()).filter((row) => row.position === 0);
    expect(first).toMatchObject({ attempts: 1, done: false });
  });

  it("reports everything unchecked from 5:55", async () => {
    fakeSites(() => found(0));
    await run(env, FOUR_AM + 115 * MINUTE);

    expect(searched).toEqual([]);
    expect(slack.map((message) => message.channel)).toEqual([
      env.SLACK_CHANNEL_GEO,
      env.SLACK_CHANNEL_GAR,
      env.SLACK_CHANNEL_CHRISTIE,
    ]);
  });

  it("starts a new queue the next day and drops old rows", async () => {
    fakeSites(() => found(0));
    await run(env, FOUR_AM);
    await run(env, FOUR_AM + 1440 * MINUTE);
    expect(await rows()).toHaveLength(2 * TOTAL);

    await run(env, FOUR_AM + 30 * 1440 * MINUTE);
    expect(await rows()).toHaveLength(TOTAL);
  });
});
