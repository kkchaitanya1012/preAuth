import { describe, expect, it } from "vitest";
import { PERSON_ONLY_KINDS } from "@/lib/schema";
import { expandV6, readJson } from "@/lib/request";
import { applyOverviewRules, combine, enforceOwner, provenNeeds } from "@/lib/rules";
import { openApp, signApp } from "@/lib/sign";
import { parseSlug } from "@/lib/slug";
import { listingOf, MemoryStore, shipped } from "@/lib/store";
import { isOfficial } from "@/lib/net";
import { weakness } from "@/lib/quote";

const L = { perDay: 3, perVisitor: 2, atOnce: 2 };

describe("limits", () => {
  it("joins, then caps by visitor, day and concurrency", async () => {
    const s = new MemoryStore();
    expect(await s.claim("1", "run", "a", "v1", L)).toBe("ok");
    expect(await s.claim("2", "run", "a", "v2", L)).toBe("same");
    expect(await s.claim("3", "run", "b", "v1", L)).toBe("ok");
    expect(await s.claim("4", "run", "c", "v2", L)).toBe("busy");
    expect(await s.claim("5", "run", "c", "v1", L)).toBe("visitor");
    await s.finish("1");
    expect(await s.claim("6", "run", "c", "v2", L)).toBe("ok");
    expect(await s.claim("7", "run", "d", "v3", L)).toBe("daily");
    expect(await s.claim("8", "resolve", null, "v3", L)).toBe("ok");
  });
  it("forgets a crashed run after six minutes", async () => {
    const s = new MemoryStore();
    await s.claim("1", "run", "a", "v1", L, 0);
    expect(await s.claim("2", "run", "a", "v2", L, 7 * 60_000)).toBe("ok");
  });
  it("lists saved apps newest first, and leaves out empty pages", async () => {
    const s = new MemoryStore();
    const [slack, linear] = ["slack.com", "linear.app"].map((d) => shipped.find((x) => x.slug === d)!);
    await s.save(slack!);
    await s.save(linear!);
    expect((await s.list()).apps.map((a) => a.slug)).toEqual(["linear.app", "slack.com"]);
    expect((await s.list("slack.com")).apps).toHaveLength(1);
    expect(Object.keys((await s.list()).apps[0]!).sort()).toEqual(["app", "reviewed", "slug", "summary"]);
    if (slack!.kind === "overview") expect(listingOf([{ ...slack!, actions: [] }]).apps).toEqual([]);
    const plan = shipped.find((x) => x.kind === "guide")!;
    if (plan.kind === "guide") expect(listingOf([{ ...plan, verdict: "unknown", steps: [] }]).guides).toEqual([]);
  });
  it("never replaces a reviewed guide", async () => {
    const s = new MemoryStore();
    const g = shipped[0]!;
    await s.save({ ...g, reviewed: true });
    await s.save({ ...g, reviewed: false, checkedAt: "2000-01-01" });
    expect((await s.get(g.slug))!.checkedAt).toBe(g.checkedAt);
  });
});

describe("signed matches", () => {
  const app = { name: "Acme", domain: "acme.com", tagline: null };
  it("accepts its own and rejects changed or expired ones", () => {
    const t = signApp(app);
    expect(openApp(t)).toEqual(app);
    const forged = Buffer.from(JSON.stringify({ app: { ...app, name: "Evil" }, exp: 9e15 })).toString("base64url");
    expect(openApp(`${forged}.${t.split(".")[1]}`)).toBeNull();
    expect(openApp(signApp(app, 0))).toBeNull();
    expect(openApp("junk")).toBeNull();
  });
});

describe("requests", () => {
  const req = (origin: string | null, body = "{}") =>
    new Request("https://pre.app/api/run", {
      method: "POST",
      body,
      headers: { host: "pre.app", "content-type": "application/json", "content-length": String(body.length), ...(origin ? { origin } : {}) },
    });
  it("accepts only same-site, small JSON", async () => {
    expect(await readJson(req("https://pre.app"))).toEqual({});
    expect(await readJson(req("https://evil.com"))).toBeUndefined();
    expect(await readJson(req(null))).toBeUndefined();
    expect(await readJson(req("https://pre.app", JSON.stringify("x".repeat(9000))))).toBeUndefined();
  });
  it("groups an IPv6 network", () => expect(expandV6("2001:db8::1").slice(0, 4)).toEqual(["2001", "db8", "0", "0"]));
});

describe("shipped pages", () => {
  it.each(shipped.map((g) => [g.slug, g] as const))("%s follows the rules", (_, g) => {
    expect(parseSlug(g.slug)).toEqual({ domain: g.app.domain, guide: g.kind === "guide" ? { actions: g.actions.map((a) => a.id).sort(), audience: g.audience } : null });
    if (g.kind === "overview") expect(applyOverviewRules(g, g.claims)).toEqual(g);
    else {
      const o = shipped.find((d) => d.kind === "overview" && d.app.domain === g.app.domain);
      const chosen = o?.kind === "overview" ? o.actions.filter((a) => g.actions.some((x) => x.id === a.id)) : [];
      expect(chosen).toHaveLength(g.actions.length);
      const settled = combine(chosen, g.audience);
      if (settled) expect(g.verdict).toBe(settled.verdict);
      for (const s of g.steps) expect(provenNeeds(s.needs, s.claimIds, g.claims), s.title).toEqual(s.needs);
    }
    const ids = new Set(g.claims.map((c) => c.id));
    expect(ids.size).toBe(g.claims.length);
    for (const s of g.kind === "guide" ? g.steps : []) {
      expect(s.claimIds.length).toBeGreaterThan(0);
      expect(s.claimIds.every((id) => ids.has(id))).toBe(true);
      expect(enforceOwner(s).owner).toBe(s.owner);
      if ((PERSON_ONLY_KINDS as readonly string[]).includes(s.kind)) expect(s.owner).toBe("you");
    }
    for (const c of g.claims) {
      if (c.label === "sourced") expect(isOfficial(c.url, g.app.domain)).toBe(true);
      if (c.label === "sourced") expect(weakness(c.claim, c.quote), c.id).toBeNull();
    }
    // Quotes stay exactly as the provider wrote them. Our own words have no em dash.
    expect(JSON.stringify({ ...g, claims: [] })).not.toContain("\u2014");
  });
});
