// Re-reads every source of a shipped guide and looks for its quotes.
// Usage: npm run check:guide -- guides/swiggy.json
import { readFile } from "node:fs/promises";

const file = process.argv[2];
if (!file) {
  console.error("Usage: npm run check:guide -- guides/<name>.json");
  process.exit(1);
}
const { normalise } = await import("../lib/quote.ts");
const guide = JSON.parse(await readFile(file, "utf8"));

const plain = (html) =>
  html
    .replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<\/?t[dh]\b[^>]*>/gi, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&nbsp;/g, " ").replace(/&amp;/g, "&");

// A quote from a table was read as Markdown, with bars between cells. The raw page has none.
const flat = (s) => normalise(s.replace(/\|/g, " "));

const urls = [...new Set(guide.claims.map((c) => c.url))];
const pages = new Map(
  await Promise.all(
    urls.map(async (u) => {
      const res = await fetch(u, { signal: AbortSignal.timeout(20_000) }).catch(() => null);
      return [u, res?.ok ? flat(plain(await res.text())) : null];
    }),
  ),
);

let bad = 0;
for (const c of guide.claims) {
  const page = pages.get(c.url);
  const ok = page?.includes(flat(c.quote));
  if (!ok) {
    bad++;
    console.log(`${c.id}  ${page === null ? "page not readable" : "QUOTE NOT FOUND"}  ${c.url}\n    ${c.quote}`);
  }
}
console.log(`${guide.claims.length - bad} of ${guide.claims.length} quotes found on ${urls.length} pages`);
process.exit(bad ? 1 : 0);
