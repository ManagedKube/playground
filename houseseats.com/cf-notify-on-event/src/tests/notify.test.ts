import { env, fetchMock } from "cloudflare:test";
import { afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { isExcluded } from "../backend/exclude";
import { notify } from "../backend/notify";

const show = (id: string, name: string) => `<h1><a href="./tickets/view/?showid=${id}">${name}</a></h1>`;

function mockSite(html: string) {
  const site = fetchMock.get("https://lv.houseseats.com");
  site.intercept({ method: "POST", path: "/member/index.bv" }).reply(200, "ok");
  site.intercept({ path: (path) => path.startsWith("/member/ajax/upcoming-shows.bv") }).reply(200, html);
}

function mockSlack(ok: boolean) {
  const sent: string[] = [];
  fetchMock
    .get("https://slack.com")
    .intercept({ method: "POST", path: "/api/chat.postMessage" })
    .reply(200, (request) => {
      sent.push((JSON.parse(String(request.body)) as { text: string }).text);
      return { ok, error: ok ? undefined : "invalid_auth" };
    });
  return sent;
}

async function savedIds() {
  const { results } = await env.DB.prepare("SELECT event_id FROM shows ORDER BY event_id").all<{
    event_id: string;
  }>();
  return results.map((row) => row.event_id);
}

beforeAll(() => {
  fetchMock.activate();
  fetchMock.disableNetConnect();
});
beforeEach(async () => {
  // Replace the seeded state with one known show.
  await env.DB.exec("DELETE FROM shows");
  await env.DB.exec("INSERT INTO shows (event_id, event_name) VALUES ('1', 'old show')");
});
afterEach(() => fetchMock.assertNoPendingInterceptors());

describe("isExcluded", () => {
  it("matches the exclude list", () => {
    expect(isExcluded("the rat pack is back")).toBe(true);
    expect(isExcluded("carrot top")).toBe(false);
  });
});

describe("notify", () => {
  it("alerts only for new shows and forgets removed ones", async () => {
    mockSite(show("2", "Carrot Top") + show("3", "Rat Pack"));
    const sent = mockSlack(true);

    const result = await notify(env);

    expect(result).toEqual({ found: 2, tracked: 1, added: 1, removed: 1 });
    expect(sent).toHaveLength(1);
    expect(sent[0]).toContain("showid=2|carrot top>");
    expect(await savedIds()).toEqual(["2"]);
  });

  it("stays quiet when nothing changed", async () => {
    mockSite(show("1", "Old Show"));

    expect(await notify(env)).toMatchObject({ added: 0, removed: 0 });
  });

  it("keeps the state when no shows come back", async () => {
    mockSite("<h1>Please log in</h1>");

    await expect(notify(env)).rejects.toThrow("No shows found");
    expect(await savedIds()).toEqual(["1"]);
  });

  it("keeps the state when Slack fails, so the alert is retried", async () => {
    mockSite(show("2", "Carrot Top"));
    mockSlack(false);

    await expect(notify(env)).rejects.toThrow("invalid_auth");
    expect(await savedIds()).toEqual(["1"]);
  });

  it("handles more shows than fit in one query or message", async () => {
    mockSite(Array.from({ length: 45 }, (_, i) => show(String(100 + i), `Show ${i}`)).join(""));
    const messages = [mockSlack(true), mockSlack(true), mockSlack(true)];

    await notify(env);

    expect(messages.flat()).toHaveLength(3);
    expect(await savedIds()).toHaveLength(45);
  });
});
