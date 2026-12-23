import "server-only";
import { setTimeout as sleep } from "node:timers/promises";
import { z } from "zod";
import type { Budget } from "./budget";
import { env } from "./env";
import { publicUrl } from "./net";

const API = "https://api.firecrawl.dev/v2";

/** Small plans allow few requests a minute, so wait and retry when told to slow down. */
const RETRY_WAITS_MS = [8_000, 20_000, 30_000];

async function call(path: string, body: unknown, signal: AbortSignal, attempt = 0): Promise<unknown> {
  const res = await fetch(`${API}${path}`, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${env.firecrawl()}` },
    body: JSON.stringify(body),
    signal: AbortSignal.any([signal, AbortSignal.timeout(45_000)]),
  });
  const wait = RETRY_WAITS_MS[attempt];
  if (res.status === 429 && wait !== undefined) {
    const asked = Number(res.headers.get("retry-after")) * 1000;
    console.warn(`Firecrawl ${path}: rate limited, attempt ${attempt + 1}`);
    await sleep(asked > 0 ? Math.min(asked, 45_000) : wait, undefined, { signal });
    return call(path, body, signal, attempt + 1);
  }
  if (!res.ok) throw new Error(`Firecrawl ${path} returned ${res.status}`);
  return res.json();
}

const searchResponse = z.object({
  data: z.object({
    web: z.array(z.object({ url: z.string(), title: z.string().nullish(), description: z.string().nullish() })).default([]),
  }),
});
export type SearchHit = { url: string; title: string; description: string };

export async function search(query: string, signal: AbortSignal, budget?: Budget): Promise<SearchHit[]> {
  budget?.search();
  const json = searchResponse.parse(await call("/search", { query: query.slice(0, 300), limit: 6 }, signal));
  return json.data.web
    .filter((h) => publicUrl(h.url))
    .map((h) => ({ url: h.url, title: (h.title ?? "").slice(0, 200), description: (h.description ?? "").slice(0, 400) }));
}

const scrapeResponse = z.object({
  data: z.object({
    markdown: z.string().nullish(),
    links: z.array(z.string()).nullish(),
    metadata: z.object({ url: z.string().nullish(), sourceURL: z.string().nullish(), statusCode: z.number().nullish() }).loose().nullish(),
  }),
});
export type Page = { finalUrl: string; markdown: string; links: string[] };

/** `fresh` bypasses Firecrawl's cache, so verification is a real second read. */
export async function scrape(input: string, by: "research" | "verify", budget: Budget): Promise<Page> {
  const url = publicUrl(input);
  if (!url) throw new Error("Address is not a public web page");
  budget.fetch(by);
  const { data } = scrapeResponse.parse(
    await call(
      "/scrape",
      {
        url: url.href,
        formats: by === "research" ? ["markdown", "links"] : ["markdown"],
        onlyMainContent: by === "research",
        ...(by === "verify" ? { maxAge: 0 } : {}),
      },
      budget.signal,
    ),
  );
  const status = data.metadata?.statusCode;
  if (status && status >= 400) throw new Error(`Page returned ${status}`);
  // Where the page ended up after redirects. If it left the public web, do not trust it.
  const final = publicUrl(data.metadata?.url ?? data.metadata?.sourceURL ?? url.href);
  if (!final) throw new Error("Page redirected to a private address");
  if (!data.markdown?.trim()) throw new Error("Page had no readable text");
  return { finalUrl: final.href, markdown: data.markdown, links: data.links ?? [] };
}
