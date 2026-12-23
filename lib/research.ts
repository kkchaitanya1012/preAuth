import "server-only";
import { z } from "zod";
import { Budget, BudgetError } from "./budget";
import { env } from "./env";
import { scrape, search, type SearchHit } from "./firecrawl";
import { isIssueUrl, searchIssues } from "./github";
import { chat, safeJson, structured, untrusted, type Message, type Tool } from "./llm";
import { isOfficial, publicUrl } from "./net";
import { classifyPrompt, deepResearchPrompt, overviewResearchPrompt, type Focus } from "./prompts";
import { accessTypeSchema, rawClaimSchema, type AccessType, type App, type Claim, type RawClaim } from "./schema";

const PAGE_CHARS = 24_000;
const MAX_TURNS = 16;

export type Classified = { accessType: AccessType; hits: SearchHit[] };

export async function classify(app: App, budget: Budget): Promise<Classified> {
  const hits = await search(`${app.name} ${app.domain} developer OAuth app registration MCP server`, budget.signal, budget);
  const { accessType } = await structured({
    model: env.researchModel(),
    messages: [
      { role: "system", content: classifyPrompt },
      { role: "user", content: `App: ${app.name} (${app.domain})\n\n${untrusted("search results", JSON.stringify(hits))}` },
    ],
    name: "submit_access_type",
    description: "Return the access type",
    schema: z.object({ accessType: accessTypeSchema }),
    maxTokens: 4000, // includes the model's own reasoning
    signal: budget.signal,
    budget,
  });
  return { accessType, hits };
}

const args = {
  search: z.object({ query: z.string().min(2).max(300) }),
  open_page: z.object({ url: z.string().max(2000) }),
  search_github_issues: z.object({ query: z.string().min(2).max(200) }),
  submit_claims: z.object({ claims: z.array(rawClaimSchema).max(40) }),
};

/** First results for a deeper look at one action. */
export async function deepStart(app: App, focus: Focus, accessType: AccessType, budget: Budget): Promise<Classified> {
  return { accessType, hits: await search(`${app.name} ${focus.actions.map((a) => a.name).join(", ").slice(0, 120)} OAuth scope review requirements`, budget.signal, budget) };
}

const MUST_COVER: [RawClaim["field"], string][] = [
  ["capability", "What can a third-party agent do in this app, and with which scopes or tools?"],
  ["requirements", "What account, plan, role, company or usage is required before others can connect?"],
  ["scopes", "Which exact scopes exist, and which need extra review?"],
  ["submission", "What must be submitted for review, listing or verification?"],
  ["timing", "How long does approval take?"],
  ["limits", "What limits apply before approval?"],
];

/** Read-only tools. The dispatcher below, not the prompt, decides what each one may do. */
const tools: Tool[] = [
  { name: "search", description: "Search the web", schema: args.search },
  { name: "open_page", description: "Read one web page", schema: args.open_page },
  { name: "search_github_issues", description: "Search public GitHub issues", schema: args.search_github_issues },
  { name: "submit_claims", description: "Finish with the claims you found", schema: args.submit_claims },
];

export async function research(
  app: App,
  start: Classified,
  deep: { focus: Focus; known: Claim[] } | null,
  budget: Budget,
  onSource: (url: string, title: string) => void,
): Promise<RawClaim[]> {
  const reachable = new Set<string>();
  const allow = (u: string) => {
    const p = publicUrl(u);
    if (p) reachable.add(p.href);
  };
  start.hits.forEach((h) => allow(h.url));
  const readFrom = new Set<string>();

  const messages: Message[] = [
    { role: "system", content: deep ? deepResearchPrompt(app, deep.focus) : overviewResearchPrompt(app, start.accessType) },
    ...(deep ? [{ role: "user" as const, content: `Already found:\n${untrusted("earlier claims", JSON.stringify(deep.known.map((c) => c.claim)))}` }] : []),
    { role: "user", content: `First search results:\n${untrusted("search results", JSON.stringify(start.hits))}` },
  ];

  async function dispatch(name: string, raw: string): Promise<string> {
    const input = safeJson(raw);
    if (name === "search") {
      const hits = await search(args.search.parse(input).query, budget.signal, budget);
      hits.forEach((h) => allow(h.url));
      return untrusted("search results", JSON.stringify(hits));
    }
    if (name === "search_github_issues") {
      const issues = await searchIssues(args.search_github_issues.parse(input).query, budget);
      for (const i of issues) {
        readFrom.add(i.url);
        onSource(i.url, i.title);
      }
      return issues.length ? untrusted("GitHub issues", JSON.stringify(issues)) : "No issues found.";
    }
    if (name === "open_page") {
      const url = publicUrl(args.open_page.parse(input).url);
      if (!url) return "Refused: not a public web address.";
      if (!reachable.has(url.href) && !isOfficial(url.href, app.domain))
        return "Refused: open only addresses from search results, links on opened pages, or the provider's domain.";
      const page = await scrape(url.href, "research", budget);
      page.links.slice(0, 300).forEach(allow);
      readFrom.add(url.href).add(page.finalUrl);
      onSource(page.finalUrl, page.markdown.match(/^#\s+(.+)$/m)?.[1]?.slice(0, 120) ?? "");
      return untrusted(page.finalUrl, page.markdown.slice(0, PAGE_CHARS));
    }
    return "Unknown tool.";
  }

  let sentBack = false;
  let garbled = false;
  for (let turn = 0; turn < MAX_TURNS + (garbled ? 1 : 0); turn++) {
    budget.signal.throwIfAborted();
    const last = turn >= MAX_TURNS - 1 || !budget.researchFundsLeft;
    const finish: Message = { role: "user", content: "Time is up. Call submit_claims now with everything you found." };
    const { content, calls } = await chat({
      model: env.researchModel(),
      messages: last ? [...messages, finish] : messages,
      tools: last ? tools.filter((t) => t.name === "submit_claims") : tools,
      maxTokens: 20_000, // room for reasoning and a full list of claims
      signal: budget.signal,
      budget,
    });

    const submit = calls.find((c) => c.function.name === "submit_claims");
    if (submit) {
      const claims = readClaims(submit.function.arguments);
      if (!claims) {
        if (garbled) throw new Error("The claims could not be read twice in a row");
        garbled = true;
        messages.push({ role: "user", content: "Your submit_claims call could not be read. Call it again with at most 25 claims, the most useful first." });
        continue;
      }
      const open = deep ? [] : MUST_COVER.filter(([field]) => !claims.some((c) => c.field === field)).map(([, question]) => question);
      if (open.length && !sentBack && !last && budget.canExplore) {
        // Stopping early is the common failure, so code checks coverage and sends it back once.
        sentBack = true;
        messages.push(
          { role: "assistant", content, tool_calls: calls },
          ...calls.map((c): Message => ({ role: "tool", tool_call_id: c.id, content: "Not accepted yet." })),
          { role: "user", content: `Still open:\n- ${open.join("\n- ")}\nSearch for these and open the provider's pages about them. Then call submit_claims again with all claims, old and new.` },
        );
        continue;
      }
      // A claim may only cite something this run really opened.
      return claims.filter((c) => {
        const u = publicUrl(c.url);
        return isIssueUrl(c.url) ? readFrom.has(c.url) : u !== null && readFrom.has(u.href);
      });
    }

    messages.push({ role: "assistant", content, ...(calls.length ? { tool_calls: calls } : {}) });
    if (!calls.length) {
      if (last) break;
      messages.push({ role: "user", content: "Continue with a tool, or call submit_claims to finish." });
      continue;
    }
    const results = await Promise.all(
      calls.map(async (c, i): Promise<Message> => {
        let out: string;
        try {
          out = i < 5 ? await dispatch(c.function.name, c.function.arguments) : "Skipped: at most 5 tools at once.";
        } catch (e) {
          budget.signal.throwIfAborted();
          out = e instanceof BudgetError ? `${e.message}. Use what you have.` : "That did not work. Try another source.";
        }
        return { role: "tool", tool_call_id: c.id, content: out };
      }),
    );
    messages.push(...results);
    if (last) break;
  }
  // An empty list here would look like "nothing exists". Failing is the honest result.
  throw new Error("Research ended without claims being submitted");
}

/** Keep the well-formed claims even if one of them is broken. Null means nothing could be read. */
function readClaims(raw: string): RawClaim[] | null {
  const list = z.object({ claims: z.array(z.unknown()) }).safeParse(safeJson(raw));
  if (!list.success) return null;
  return list.data.claims.slice(0, 40).flatMap((c) => {
    const p = rawClaimSchema.safeParse(c);
    return p.success ? [p.data] : [];
  });
}
