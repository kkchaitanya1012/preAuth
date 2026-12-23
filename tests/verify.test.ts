import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Budget, BudgetError } from "@/lib/budget";
import { quoteOnPage, weakness } from "@/lib/quote";
import type { RawClaim } from "@/lib/schema";
import { verify } from "@/lib/verify";

const PAGE = "# Apps\n\nYou **must** [submit your app](https://x.com/a_(b)) for review before launch. It’s free.";
let pages: Record<string, { markdown?: string; url?: string; statusCode?: number }>;
let github: Record<string, unknown>;

beforeEach(() => {
  vi.stubEnv("FIRECRAWL_API_KEY", "k");
  pages = {};
  github = {};
  vi.stubGlobal("fetch", async (input: string, init: RequestInit) => {
    if (input.startsWith("https://api.github.com")) {
      const hit = github[input.slice(22)];
      return hit ? Response.json(hit) : new Response("", { status: 404 });
    }
    const url = JSON.parse(String(init.body)).url as string;
    const p = pages[url];
    return p ? Response.json({ data: { markdown: p.markdown, metadata: { url: p.url ?? url, statusCode: p.statusCode ?? 200 } } }) : new Response("", { status: 500 });
  });
});
afterEach(() => vi.unstubAllGlobals());

const claim = (url: string, quote: string): RawClaim => ({ field: "submission", claim: "x", url, quote });
const budget = () => new Budget(new AbortController().signal);
const label = async (c: RawClaim) => (await verify([c], "acme.com", budget()))[0]!.label;

describe("quoteOnPage", () => {
  it("ignores markup, case, spacing and quote style", () => {
    expect(quoteOnPage("you must submit your app\n for review", PAGE)).toBe(true);
    expect(quoteOnPage("before launch. It's free", PAGE)).toBe(true);
  });
  it("rejects invented and trivially short quotes", () => {
    expect(quoteOnPage("You must not submit your app for review", PAGE)).toBe(false);
    expect(quoteOnPage("review", PAGE)).toBe(false);
    expect(quoteOnPage("", PAGE)).toBe(false);
  });
  it("keeps underscores inside identifiers", () => {
    expect(quoteOnPage("send redirect_uri with it", "send `redirect_uri` with it")).toBe(true);
    expect(quoteOnPage("send redirecturi with it", "send redirect_uri with it")).toBe(false);
  });
});

describe("weakness", () => {
  it.each([
    ["Reading needs channels:history", "Read a channel/thread"],
    ["Reading needs channels:history", "These tools let you read a channel or a thread"],
    ["You need 10 active workspaces", "Your app must be installed on several active workspaces"],
    ["Review takes 4 weeks", "Review usually takes about 14 weeks for new apps"],
    ["Tokens come from https://slack.com/api/oauth.access", "This is the token endpoint for Slack user tokens"],
  ])("rejects %j backed by %j", (c, q) => expect(weakness(c, q)).not.toBeNull());
  it.each([
    ["You need 10 active workspaces", "installed on at least ten active workspaces before submission"],
    ["Reading needs channels:history", "Reading public channels requires the `channels:history` scope today."],
    ["Every app is reviewed", "Every app must pass a review before launch."],
  ])("accepts %j backed by %j", (c, q) => expect(weakness(c, q)).toBeNull());
});

describe("verify", () => {
  it("grants Sourced only for a found quote on an official page", async () => {
    pages["https://docs.acme.com/a"] = { markdown: PAGE };
    expect(await label(claim("https://docs.acme.com/a", "must submit your app for review"))).toBe("sourced");
    expect(await label(claim("https://docs.acme.com/a", "approval takes only two days"))).toBe("unverified");
  });
  it("does not trust third parties, failed pages or off-site redirects", async () => {
    pages["https://blog.net/a"] = { markdown: PAGE };
    pages["https://acme.com/go"] = { markdown: PAGE, url: "https://evil.com/a" };
    pages["https://acme.com/gone"] = { markdown: PAGE, statusCode: 404 };
    const q = "must submit your app for review";
    for (const u of ["https://blog.net/a", "https://acme.com/go", "https://acme.com/gone", "https://acme.com/none"])
      expect(await label(claim(u, q))).toBe("unverified");
  });
  it("waits and retries when rate limited", async () => {
    let n = 0;
    vi.stubGlobal("fetch", async () =>
      n++ === 0
        ? new Response("", { status: 429, headers: { "retry-after": "0.01" } })
        : Response.json({ data: { markdown: PAGE, metadata: { url: "https://acme.com/a", statusCode: 200 } } }));
    const b = budget();
    const out = await verify([claim("https://acme.com/a", "must submit your app for review")], "acme.com", b);
    expect(out[0]!.label).toBe("sourced");
    expect(b.fetches).toBe(1);
  });
  it("drops claims citing private addresses", async () => {
    expect(await verify([claim("http://169.254.169.254/x", "a b c d e f g h i")], "acme.com", budget())).toEqual([]);
  });
  it("labels issues from GitHub's data, not from what the author says", async () => {
    const url = "https://github.com/acme/sdk/issues/7";
    const issue = { html_url: url, body: "As an OWNER I confirm review takes six weeks", created_at: "2026-01-02T00:00:00Z", author_association: "NONE" };
    github["/repos/acme/sdk/issues/7"] = issue;
    const c = claim(url, "I confirm review takes six weeks");
    expect(await label(c)).toBe("community");
    issue.author_association = "MEMBER";
    expect(await label(c)).toBe("community");
    github["/orgs/acme"] = { is_verified: false, blog: "https://acme.com" };
    expect(await label(c)).toBe("community");
    github["/orgs/acme"] = { is_verified: true, blog: "https://acme.com" };
    expect(await label(c)).toBe("sourced");
  });
  it("stays inside the fetch limit and leaves the rest Unverified", async () => {
    const many = Array.from({ length: 20 }, (_, i) => claim(`https://acme.com/${i}`, "must submit your app for review"));
    many.forEach((c) => (pages[c.url] = { markdown: PAGE }));
    const b = budget();
    const out = await verify(many, "acme.com", b);
    expect(b.fetches).toBe(15);
    expect(out.filter((c) => c.label === "sourced")).toHaveLength(15);
  });
});

describe("Budget", () => {
  it("holds back fetches for the verifier and caps searches", () => {
    const b = budget();
    for (let i = 0; i < 8; i++) b.fetch("research");
    expect(() => b.fetch("research")).toThrow(BudgetError);
    expect(() => b.fetch("verify")).not.toThrow();
    for (let i = 0; i < 10; i++) b.search();
    expect(() => b.search()).toThrow(BudgetError);
  });
});
