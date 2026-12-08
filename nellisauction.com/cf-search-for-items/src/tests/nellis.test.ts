import { afterEach, describe, expect, it, vi } from "vitest";
import { LISTS, parseItems } from "../backend/items";
import { search } from "../backend/nellis";

// Answers the next fetch with a page delivered in the given pieces.
function respondWith(...pieces: string[]) {
  const encoder = new TextEncoder();
  const body = new ReadableStream({
    start(controller) {
      for (const piece of pieces) controller.enqueue(encoder.encode(piece));
      controller.close();
    },
  });
  return vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(body));
}

afterEach(() => vi.restoreAllMocks());

describe("items", () => {
  it("drops blank lines and surrounding space", () => {
    expect(parseItems("a \n\n b c\n")).toEqual(["a", "b c"]);
  });

  it("loads every list", () => {
    expect(LISTS.every((list) => list.items.length > 0)).toBe(true);
  });
});

describe("search", () => {
  it("reads the count and encodes the item", async () => {
    const fetch = respondWith('<p class="truncate">208 items found for x</p>');

    expect(await search("fisher & paykel")).toMatchObject({ outcome: "ok", count: 208 });
    expect(fetch.mock.calls[0][0]).toBe(
      "https://www.nellisauction.com/search?query=fisher%20%26%20paykel",
    );
  });

  it("reads a count of zero", async () => {
    respondWith("<p>0 items found for x</p>");
    expect(await search("x")).toMatchObject({ outcome: "ok", count: 0 });
  });

  it("finds a count split between chunks and wrapped in tags", async () => {
    respondWith("<p><b>1,2", "08</b> <span>item", "s</span> found</p>");
    expect(await search("x")).toMatchObject({ outcome: "ok", count: 1208 });
  });

  it("reports a CAPTCHA page", async () => {
    respondWith("<script>productName: 'RecaptchaChallengePageUi'</script>");
    expect(await search("x")).toMatchObject({ outcome: "captcha", count: null });
  });

  it("reports any other page without a count", async () => {
    respondWith("<h1>Service unavailable</h1>");
    expect(await search("x")).toMatchObject({ outcome: "unrecognized", count: null });
  });
});
