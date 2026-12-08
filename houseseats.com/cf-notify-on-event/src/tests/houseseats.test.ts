import { fetchMock } from "cloudflare:test";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { fetchShows, parseShows } from "../backend/houseseats";

const PAGE = '<h1><a href="./tickets/view/?showid=163">Carrot Top</a></h1>';

beforeAll(() => {
  fetchMock.activate();
  fetchMock.disableNetConnect();
});
afterEach(() => fetchMock.assertNoPendingInterceptors());

describe("parseShows", () => {
  it("extracts lowercased show ids and names", () => {
    expect(parseShows(PAGE)).toEqual([{ id: "163", name: "carrot top" }]);
  });

  it("matches markup in any letter case", () => {
    expect(parseShows(PAGE.toUpperCase())).toEqual([{ id: "163", name: "carrot top" }]);
  });

  it("returns nothing for a page without shows", () => {
    expect(parseShows("<h1>Please log in</h1>")).toEqual([]);
  });
});

describe("fetchShows", () => {
  it("carries the session cookie through the login redirect", async () => {
    const site = fetchMock.get("https://lv.houseseats.com");
    const withCookie = { headers: { cookie: "session=abc" } };
    site
      .intercept({ method: "POST", path: "/member/index.bv" })
      .reply(302, "", { headers: { "set-cookie": "session=abc; Path=/", location: "/member/home.bv" } });
    site.intercept({ path: "/member/home.bv", ...withCookie }).reply(200, "ok");
    site
      .intercept({ path: (path) => path.startsWith("/member/ajax/upcoming-shows.bv"), ...withCookie })
      .reply(200, PAGE);

    const result = await fetchShows({ HOUSESEAT_USERNAME: "user", HOUSESEAT_PASSWORD: "pass" });

    expect(result.shows).toHaveLength(1);
  });
});
