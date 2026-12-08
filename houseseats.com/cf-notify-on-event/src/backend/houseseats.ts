import type { Env } from "./env";

const BASE_URL = "https://lv.houseseats.com";
const LOGIN_URL = `${BASE_URL}/member/index.bv`;
const SHOWS_URL = `${BASE_URL}/member/ajax/upcoming-shows.bv?supersecret=&search=&sortField=&startMonthYear=&endMonthYear=&startDate=&endDate=&start=0`;

const HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/58.0.3029.110 Safari/537.3",
  Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
  "Accept-Language": "en-US,en;q=0.5",
};

const MAX_REDIRECTS = 5;
const TIMEOUT_MS = 15_000;

export interface Show {
  id: string;
  name: string;
}

export function parseShows(html: string): Show[] {
  const pattern = /<h1><a href="\.\/tickets\/view\/\?showid=(.*?)">(.*?)<\/a><\/h1>/gi;
  // Lowercase only what is kept: copying the whole page costs CPU on every run.
  return Array.from(html.matchAll(pattern), (m) => ({
    id: m[1].toLowerCase(),
    name: m[2].toLowerCase(),
  }));
}

// fetch() in Workers keeps no cookies, so redirects are followed by hand to
// capture and resend the session cookie at every hop.
async function request(
  url: string,
  cookies: Map<string, string>,
  body?: URLSearchParams,
): Promise<Response> {
  let target = url;
  let form = body;

  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const headers = new Headers(HEADERS);
    if (cookies.size > 0) {
      headers.set("Cookie", Array.from(cookies, ([k, v]) => `${k}=${v}`).join("; "));
    }

    const response = await fetch(target, {
      method: form ? "POST" : "GET",
      body: form,
      headers,
      redirect: "manual",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });

    for (const cookie of response.headers.getSetCookie()) {
      const pair = cookie.split(";")[0];
      const split = pair.indexOf("=");
      if (split > 0) cookies.set(pair.slice(0, split).trim(), pair.slice(split + 1));
    }

    const location = response.headers.get("Location");
    if (response.status < 300 || response.status >= 400 || !location) return response;

    const next = new URL(location, target);
    if (next.hostname !== new URL(BASE_URL).hostname) {
      throw new Error(`Refusing redirect to another host: ${next.hostname}`);
    }
    target = next.toString();
    if (response.status !== 307 && response.status !== 308) form = undefined;
  }

  throw new Error("Too many redirects");
}

export async function fetchShows(env: Pick<Env, "HOUSESEAT_USERNAME" | "HOUSESEAT_PASSWORD">) {
  if (!env.HOUSESEAT_USERNAME || !env.HOUSESEAT_PASSWORD) {
    throw new Error("HOUSESEAT_USERNAME and HOUSESEAT_PASSWORD must be set");
  }

  const cookies = new Map<string, string>();
  const login = await request(
    LOGIN_URL,
    cookies,
    new URLSearchParams({
      email: env.HOUSESEAT_USERNAME,
      password: env.HOUSESEAT_PASSWORD,
      submit: "login",
      lastplace: "",
    }),
  );
  await login.body?.cancel();

  const response = await request(SHOWS_URL, cookies);
  const html = await response.text();

  return {
    loginStatus: login.status,
    showsStatus: response.status,
    pageLength: html.length,
    shows: parseShows(html),
  };
}
