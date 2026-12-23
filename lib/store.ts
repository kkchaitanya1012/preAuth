import "server-only";
import { createHash } from "node:crypto";
import { appendFileSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { env } from "./env";
import { pages } from "@/guides";
import { z } from "zod";
import { docSchema, guideSchema, overviewSchema, type Doc, type Overview } from "./schema";

/** Shipped with the code. These always win over a stored page with the same slug. */
export const shipped: Doc[] = pages.map((d) => docSchema.parse(d));

export type Kind = "run" | "write" | "resolve";
export type Claimed = "ok" | "daily" | "visitor" | "busy" | "same";
export type Limits = { perDay: number; perVisitor: number; atOnce: number };
type RunResult = { status: "done" | "failed"; costUsd: number; steps: unknown };

/** The few fields a list needs, so the home page never loads whole documents. */
const listedAppSchema = overviewSchema.pick({ slug: true, app: true, summary: true, reviewed: true });
const listedGuideSchema = guideSchema.pick({ slug: true, app: true, actions: true, audience: true, verdict: true });
export type ListedApp = z.infer<typeof listedAppSchema>;
export type ListedGuide = z.infer<typeof listedGuideSchema>;
export type Listing = { apps: ListedApp[]; guides: ListedGuide[] };

/** An overview with no actions, or a plan with no steps, would only waste the reader's click. */
export function listingOf(docs: Doc[]): Listing {
  return {
    apps: docs.flatMap((d) => (d.kind === "overview" && d.actions.length ? [listedAppSchema.parse(d)] : [])),
    guides: docs.flatMap((d) => (d.kind === "guide" && d.verdict !== "unknown" && d.steps.length ? [listedGuideSchema.parse(d)] : [])),
  };
}

export interface Store {
  /** Saved pages, newest first. */
  list(domain?: string): Promise<Listing>;
  get(slug: string): Promise<Doc | null>;
  save(guide: Doc): Promise<void>;
  /** Check every limit and record the use in one atomic step, before any paid call. */
  claim(id: string, kind: Kind, slug: string | null, visitor: string, limits: Limits): Promise<Claimed>;
  finish(id: string, r: RunResult): Promise<void>;
}

const STALE_MS = 6 * 60 * 1000;

export class MemoryStore implements Store {
  private guides = new Map<string, Doc>();
  private uses = new Map<string, { kind: Kind; slug: string | null; visitor: string; at: number; running: boolean }>();

  async get(slug: string) {
    return this.guides.get(slug) ?? null;
  }
  async list(domain?: string) {
    return listingOf([...this.guides.values()].reverse().filter((d) => !domain || d.app.domain === domain));
  }
  async save(guide: Doc) {
    if (!this.guides.get(guide.slug)?.reviewed) this.guides.set(guide.slug, guide);
  }
  async claim(id: string, kind: Kind, slug: string | null, visitor: string, l: Limits, now = Date.now()): Promise<Claimed> {
    const day = [...this.uses.values()].filter((u) => u.kind === kind && u.at > now - 86_400_000);
    const running = day.filter((u) => u.running && u.at > now - STALE_MS);
    if (slug && running.some((u) => u.slug === slug)) return "same";
    if (day.filter((u) => u.visitor === visitor).length >= l.perVisitor) return "visitor";
    if (day.length >= l.perDay) return "daily";
    if (running.length >= l.atOnce) return "busy";
    this.uses.set(id, { kind, slug, visitor, at: now, running: true });
    return "ok";
  }
  async finish(id: string, _r?: RunResult) {
    const u = this.uses.get(id);
    if (u) u.running = false;
  }
}

/** Development only: keeps guides and a cost log in .data/, so a restart does not lose paid work. */
class LocalStore extends MemoryStore {
  private dir = join(process.cwd(), ".data");
  private file = (slug: string) => join(this.dir, `${slug.length > 200 ? createHash("sha256").update(slug).digest("hex") : encodeURIComponent(slug)}.json`);

  override async get(slug: string) {
    try {
      return docSchema.parse(JSON.parse(readFileSync(this.file(slug), "utf8")));
    } catch {
      return null;
    }
  }
  override async list(domain?: string) {
    let files: string[] = [];
    try {
      files = readdirSync(this.dir).filter((f) => f.endsWith(".json"));
    } catch {
      // Nothing has been saved yet.
    }
    const docs = files
      .map((f) => join(this.dir, f))
      .map((f) => ({ f, at: statSync(f).mtimeMs }))
      .sort((a, b) => b.at - a.at)
      .flatMap(({ f }) => {
        try {
          return [docSchema.parse(JSON.parse(readFileSync(f, "utf8")))];
        } catch {
          return []; // A file from an older version.
        }
      });
    return listingOf(docs.filter((d) => !domain || d.app.domain === domain));
  }
  override async save(guide: Doc) {
    if ((await this.get(guide.slug))?.reviewed) return;
    mkdirSync(this.dir, { recursive: true });
    writeFileSync(this.file(guide.slug), JSON.stringify(guide, null, 2));
  }
  override async finish(id: string, r: RunResult) {
    await super.finish(id);
    if (!r.steps) return;
    mkdirSync(this.dir, { recursive: true });
    appendFileSync(join(this.dir, "runs.jsonl"), `${JSON.stringify({ id, at: new Date().toISOString(), ...r })}\n`);
  }
}

class SupabaseStore implements Store {
  constructor(
    private url: string,
    private key: string,
  ) {}

  private async req(path: string, init?: RequestInit) {
    const res = await fetch(`${this.url.replace(/\/$/, "")}/rest/v1/${path}`, {
      ...init,
      cache: "no-store",
      headers: {
        apikey: this.key,
        // Only the older keys are JWTs. The newer sb_secret_ keys belong on the apikey header alone.
        ...(this.key.startsWith("eyJ") && { authorization: `Bearer ${this.key}` }),
        "content-type": "application/json",
        ...init?.headers,
      },
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) throw new Error(`Supabase returned ${res.status}`);
    const text = await res.text();
    return text ? JSON.parse(text) : null;
  }
  private rpc = (fn: string, body: unknown) => this.req(`rpc/${fn}`, { method: "POST", body: JSON.stringify(body) });

  async get(slug: string) {
    const rows = await this.req(`guides?slug=eq.${encodeURIComponent(slug)}&select=body,reviewed`);
    if (!rows?.[0]) return null;
    // The column, which only the owner can change, decides whether a guide counts as reviewed.
    const parsed = docSchema.safeParse({ ...rows[0].body, reviewed: rows[0].reviewed });
    return parsed.success ? parsed.data : null;
  }
  async list(domain?: string): Promise<Listing> {
    const only = domain ? `&body->app->>domain=eq.${encodeURIComponent(domain)}` : "";
    const [apps, guides] = await Promise.all([
      this.req(`guides?body->>kind=eq.overview&body->actions->0=not.is.null${only}&select=slug,reviewed,app:body->app,summary:body->summary&order=checked_at.desc&limit=${MAX_APPS}`),
      this.req(
        `guides?body->>kind=eq.guide&body->steps->0=not.is.null&body->>verdict=neq.unknown${only}&select=slug,app:body->app,actions:body->actions,audience:body->audience,verdict:body->verdict&order=checked_at.desc&limit=${MAX_GUIDES}`,
      ),
    ]);
    const good = <T>(schema: z.ZodType<T>, rows: unknown[]) => rows.flatMap((x) => schema.safeParse(x).data ?? []);
    return { apps: good(listedAppSchema, apps ?? []), guides: good(listedGuideSchema, guides ?? []) };
  }
  async save(guide: Doc) {
    await this.rpc("save_guide", { p_slug: guide.slug, p_body: guide });
  }
  async claim(id: string, kind: Kind, slug: string | null, visitor: string, l: Limits): Promise<Claimed> {
    return this.rpc("claim_use", {
      p_id: id,
      p_kind: kind,
      p_slug: slug,
      p_visitor: visitor,
      p_per_day: l.perDay,
      p_per_visitor: l.perVisitor,
      p_at_once: l.atOnce,
    });
  }
  async finish(id: string, r: RunResult) {
    await this.req(`runs?id=eq.${id}`, {
      method: "PATCH",
      body: JSON.stringify({ status: r.status, cost_usd: r.costUsd, steps: r.steps }),
    });
  }
}

const shared = globalThis as unknown as { preAuthStore?: Store };

export function store(): Store {
  const url = env.supabaseUrl();
  const key = env.supabaseKey();
  return (shared.preAuthStore ??= url && key ? new SupabaseStore(url, key) : new LocalStore());
}

export async function getDoc(slug: string): Promise<Doc | null> {
  return shipped.find((d) => d.slug === slug) ?? store().get(slug);
}

export async function getOverview(domain: string): Promise<Overview | null> {
  const doc = await getDoc(domain);
  return doc?.kind === "overview" ? doc : null;
}

export async function saveDoc(doc: Doc): Promise<void> {
  if (shipped.some((d) => d.slug === doc.slug)) return;
  await store().save({ ...doc, reviewed: false });
}

/** Newest apps and plans shown on the home page. Older ones still open from a search or their link. */
const MAX_APPS = 60;
const MAX_GUIDES = 300;

export type SavedApp = ListedApp & { guides: ListedGuide[] };

/** Shipped pages first, then everything people have checked, newest first. */
export async function savedApps(): Promise<SavedApp[]> {
  const { apps, guides } = await listed();
  return apps.map((a) => ({ ...a, guides: guides.filter((g) => g.app.domain === a.app.domain) }));
}
export const savedGuides = async (domain: string) => (await listed(domain)).guides;

async function listed(domain?: string): Promise<Listing> {
  const own = listingOf(shipped.filter((d) => !domain || d.app.domain === domain));
  // The home page must open even when storage is down.
  const live = await store().list(domain).catch(() => ({ apps: [], guides: [] }));
  const known = new Set(shipped.map((d) => d.slug));
  const fresh = <T extends { slug: string }>(rows: T[]) => rows.filter((r) => !known.has(r.slug));
  return { apps: [...own.apps, ...fresh(live.apps)], guides: [...own.guides, ...fresh(live.guides)] };
}
