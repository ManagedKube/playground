// A search and its Slack message must finish before the next run starts.
const TIMEOUT_MS = 45_000;

// Enough to hold a count phrase that is split between two chunks.
const OVERLAP = 2_000;

// "<n> items found", allowing tags between the words. Matching the raw HTML
// avoids stripping every tag from a page of more than a million characters.
const GAP = "(?:\\s|&nbsp;|<[^>]*>)+";
const COUNT = new RegExp(`(\\d[\\d,]*)${GAP}items?${GAP}found`, "i");

const HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/58.0.3029.110 Safari/537.3",
  Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
  "Accept-Language": "en-US,en;q=0.5",
};

export interface SearchResult {
  outcome: "ok" | "captcha" | "unrecognized";
  count: number | null;
  status: number;
  charsRead: number;
}

export function searchUrl(item: string): string {
  return `https://www.nellisauction.com/search?query=${encodeURIComponent(item)}`;
}

export async function search(item: string): Promise<SearchResult> {
  const response = await fetch(searchUrl(item), {
    headers: HEADERS,
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const { status } = response;
  const decoder = new TextDecoder();
  let tail = "";
  let charsRead = 0;
  let captcha = false;

  const reader = response.body?.getReader();
  while (reader) {
    const { done, value } = await reader.read();
    if (done) break;

    const chunk = decoder.decode(value, { stream: true });
    charsRead += chunk.length;
    const text = tail + chunk;

    const match = COUNT.exec(text);
    if (match) {
      // The count is near the top, so skip the rest of the page.
      await reader.cancel();
      return { outcome: "ok", count: Number(match[1].replaceAll(",", "")), status, charsRead };
    }

    captcha ||= /captcha/i.test(text);
    tail = text.slice(-OVERLAP);
  }

  return { outcome: captcha ? "captcha" : "unrecognized", count: null, status, charsRead };
}
