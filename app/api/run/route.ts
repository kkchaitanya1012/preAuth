import { randomUUID } from "node:crypto";
import { z } from "zod";
import { Budget } from "@/lib/budget";
import { env, liveRunsReady } from "@/lib/env";
import { makeGuide, makeOverview, needsResearch } from "@/lib/pipeline";
import { fail, LIMIT_MESSAGES, readJson, visitorOf } from "@/lib/request";
import { SLUG_MAX, type Doc, type RunEvent } from "@/lib/schema";
import { openApp } from "@/lib/sign";
import { overviewSlug, parseSlug } from "@/lib/slug";
import { getDoc, getOverview, saveDoc, store, type Kind } from "@/lib/store";

export const maxDuration = 300;
const DEADLINE_MS = 280_000;
/** Either a signed app choice, which makes an overview, or the link of one guide inside a known overview. */
const body = z.union([z.strictObject({ token: z.string().max(3000) }), z.strictObject({ guide: z.string().max(SLUG_MAX) })]);

type Make = (budget: Budget, emit: (e: RunEvent) => void) => Promise<Doc[]>;
type Job = { slug: string; kind: Kind; make: Make };

async function plan(input: z.infer<typeof body>): Promise<Job | string> {
  if ("token" in input) {
    const app = env.secret() ? openApp(input.token) : null;
    if (!app) return "This choice has expired. Search for the app again.";
    return { slug: overviewSlug(app.domain), kind: "run", make: async (budget, emit) => [await makeOverview(app, budget, emit)] };
  }
  const parsed = parseSlug(input.guide);
  const overview = parsed?.guide ? await getOverview(parsed.domain) : null;
  const actions = overview?.actions.filter((a) => parsed?.guide?.actions.includes(a.id)) ?? [];
  if (!parsed?.guide || !overview || actions.length !== parsed.guide.actions.length) return "This action is not part of the app's overview. Search for the app again.";
  const { audience } = parsed.guide;
  return {
    slug: input.guide,
    kind: needsResearch(actions, audience) ? "run" : "write",
    make: async (budget, emit) => {
      const out = await makeGuide(overview, actions, audience, budget, emit);
      return out.overview ? [out.guide, out.overview] : [out.guide];
    },
  };
}

export async function POST(req: Request) {
  const input = body.safeParse(await readJson(req));
  if (!input.success) return fail(400, "Something was missing from that request. Start the search again.");

  const id = randomUUID();
  let job: Job;
  try {
    const planned = await plan(input.data);
    if (typeof planned === "string") return fail(400, planned);
    job = planned;
    const saved = await getDoc(job.slug);
    // An overview that found nothing is worth another try. Limits still apply below.
    if (saved && !(saved.kind === "overview" && !saved.actions.length && !saved.reviewed)) return Response.json({ slug: job.slug });
    if (!liveRunsReady()) return fail(503, "Live runs are switched off right now. Saved guides still open.");
    const l = env.limits();
    const claimed = await store().claim(
      id,
      job.kind,
      job.slug,
      visitorOf(req),
      job.kind === "write"
        ? { perDay: l.writesPerDay, perVisitor: l.writesPerVisitor, atOnce: l.writesAtOnce }
        : { perDay: l.runsPerDay, perVisitor: l.runsPerVisitor, atOnce: l.runsAtOnce },
    );
    // Someone is already building this page: wait for theirs instead of paying twice.
    if (claimed === "same") return Response.json({ waitFor: job.slug }, { status: 202 });
    if (claimed !== "ok") return fail(429, LIMIT_MESSAGES[claimed]);
  } catch (e) {
    console.error("run: start failed", e instanceof Error ? e.message : "");
    return fail(503, "Live runs are not available right now. Try again in a minute.");
  }

  const stop = new AbortController();
  const budget = new Budget(AbortSignal.any([req.signal, stop.signal, AbortSignal.timeout(DEADLINE_MS)]));
  const log: RunEvent[] = [];
  const enc = new TextEncoder();

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const emit = (e: RunEvent) => {
        if (log.length < 200) log.push(e);
        try {
          controller.enqueue(enc.encode(`${JSON.stringify(e)}\n`));
        } catch {
          // The reader has gone. cancel() stops the paid work.
        }
      };
      let status: "done" | "failed" = "failed";
      try {
        const docs = await job.make(budget, emit);
        budget.signal.throwIfAborted();
        emit({ type: "stage", stage: "save" });
        for (const doc of docs) await saveDoc(doc);
        status = "done";
        emit({ type: "done", slug: job.slug });
      } catch (e) {
        console.error("run failed", id, e instanceof Error ? e.message : "");
        emit({
          type: "error",
          message: budget.signal.aborted
            ? "The run took too long and was stopped. Nothing was saved."
            : "The run failed before it was finished. Nothing was saved.",
        });
      } finally {
        const steps = { searches: budget.searches, fetches: budget.fetches, events: log };
        await store().finish(id, { status, costUsd: budget.costUsd, steps }).catch(() => {});
        try {
          controller.close();
        } catch {}
      }
    },
    cancel() {
      stop.abort();
    },
  });

  return new Response(stream, {
    headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store", "x-accel-buffering": "no" },
  });
}
