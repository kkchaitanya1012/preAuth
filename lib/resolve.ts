import "server-only";
import { z } from "zod";
import { env } from "./env";
import { search } from "./firecrawl";
import { structured, untrusted } from "./llm";
import { normaliseDomain, registrable } from "./net";
import { resolvePrompt } from "./prompts";
import type { App } from "./schema";

const matches = z.object({
  matches: z.array(z.object({ name: z.string().min(1).max(80), domain: z.string().max(253), tagline: z.string().max(160).nullable() })).max(3),
});

const looksLikeUrl = (q: string) => /^[a-z][a-z0-9+.-]*:\/\//i.test(q) || /^[^\s]+\.[a-z]{2,}(?:\/\S*)?$/i.test(q);

export async function resolve(query: string, signal: AbortSignal): Promise<App[]> {
  const typed = looksLikeUrl(query) ? normaliseDomain(query) : null;
  if (looksLikeUrl(query) && !typed) return [];

  const hits = await search(typed ? `site:${typed}` : `${query} official website app`, signal);
  const seen = new Set(hits.map((h) => normaliseDomain(h.url)).filter((d) => d !== null).map(registrable));

  if (typed) {
    // The developer gave the exact site, so the domain is settled. Only its description is looked up.
    const title = hits.find((h) => registrable(normaliseDomain(h.url) ?? "") === registrable(typed))?.title;
    const name = title?.split(/\s[|:·-]\s/)[0]?.trim().slice(0, 80) || typed;
    return [{ name, domain: typed, tagline: null }];
  }

  const { matches: found } = await structured({
    model: env.researchModel(),
    messages: [
      { role: "system", content: resolvePrompt },
      { role: "user", content: `Typed name: ${JSON.stringify(query)}\n\n${untrusted("search results", JSON.stringify(hits))}` },
    ],
    name: "submit_matches",
    description: "Return the matching apps",
    schema: matches,
    maxTokens: 4000, // includes the model's own reasoning
    signal,
  });

  const out = new Map<string, App>();
  for (const m of found) {
    const domain = normaliseDomain(m.domain);
    // A domain that is not in the results was made up.
    if (!domain || !seen.has(registrable(domain)) || out.has(domain)) continue;
    out.set(domain, { name: m.name.trim(), domain, tagline: m.tagline?.trim() || null });
  }
  return [...out.values()].slice(0, 3);
}
