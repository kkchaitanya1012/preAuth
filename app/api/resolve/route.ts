import { randomUUID } from "node:crypto";
import { z } from "zod";
import { env, liveRunsReady } from "@/lib/env";
import { fail, LIMIT_MESSAGES, readJson, visitorOf } from "@/lib/request";
import { resolve } from "@/lib/resolve";
import type { Match } from "@/lib/schema";
import { signApp } from "@/lib/sign";
import { store } from "@/lib/store";

export const maxDuration = 60;
const body = z.object({ query: z.string().trim().min(2).max(200) });

export async function POST(req: Request) {
  const input = body.safeParse(await readJson(req));
  if (!input.success) return fail(400, "Enter an app name or its website.");
  if (!liveRunsReady()) return fail(503, "Live search is switched off right now. Saved guides still open.");

  const id = randomUUID();
  const l = env.limits();
  try {
    const claimed = await store().claim(id, "resolve", null, visitorOf(req), {
      perDay: l.resolvesPerDay,
      perVisitor: l.resolvesPerVisitor,
      atOnce: 5,
    });
    if (claimed !== "ok") return fail(429, claimed === "same" ? LIMIT_MESSAGES.busy : LIMIT_MESSAGES[claimed]);
  } catch (e) {
    console.error("resolve: claim failed", e instanceof Error ? e.message : "");
    return fail(503, "Search is not available right now. Try again in a minute.");
  }

  let status: "done" | "failed" = "failed";
  try {
    const signal = AbortSignal.any([req.signal, AbortSignal.timeout(50_000)]);
    const apps = await resolve(input.data.query, signal);
    status = "done";
    const matches: Match[] = apps.map((a) => ({ ...a, token: signApp(a) }));
    return Response.json({ matches }, { headers: { "cache-control": "no-store" } });
  } catch (e) {
    console.error("resolve failed", e instanceof Error ? e.message : "");
    return fail(502, "The search did not finish. Try again.");
  } finally {
    await store().finish(id, { status, costUsd: 0, steps: null }).catch(() => {});
  }
}
