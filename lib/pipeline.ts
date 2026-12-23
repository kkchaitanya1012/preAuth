import "server-only";
import type { Budget } from "./budget";
import type { Focus } from "./prompts";
import { classify, deepStart, research, type Classified } from "./research";
import type { App, AppAction, Audience, Claim, Guide, Overview, RunEvent } from "./schema";
import { combine } from "./rules";
import { verify } from "./verify";
import { writeGuide, writeOverview } from "./write";

type Emit = (e: RunEvent) => void;

async function gather(app: App, start: Classified, deep: { focus: Focus; known: Claim[] } | null, budget: Budget, emit: Emit): Promise<Claim[]> {
  emit({ type: "stage", stage: "research" });
  const seen = new Set<string>();
  const raw = await research(app, start, deep, budget, (url, title) => {
    if (!seen.has(url)) emit({ type: "source", url, title });
    seen.add(url);
  });
  emit({ type: "stage", stage: "verify" });
  emit({ type: "count", found: raw.length, checked: 0 });
  return verify(raw, app.domain, budget, (checked) => emit({ type: "count", found: raw.length, checked }), deep?.known.length ?? 0);
}

/** One research run for the whole app. */
export async function makeOverview(app: App, budget: Budget, emit: Emit): Promise<Overview> {
  emit({ type: "plan", stages: ["classify", "research", "verify", "write", "save"] });
  emit({ type: "stage", stage: "classify" });
  const start = await classify(app, budget);
  const claims = await gather(app, start, null, budget, emit);
  emit({ type: "stage", stage: "write" });
  return writeOverview(app, claims, budget);
}

/**
 * With no settled action, the choice earns fresh research. Otherwise it is written up from claims already checked,
 * and any unsettled action in it stays Unknown.
 */
export const needsResearch = (actions: AppAction[], audience: Audience) => combine(actions, audience) === null;

export async function makeGuide(
  overview: Overview,
  actions: AppAction[],
  audience: Audience,
  budget: Budget,
  emit: Emit,
): Promise<{ guide: Guide; overview: Overview | null }> {
  const { app } = overview;
  const settled = combine(actions, audience);
  if (settled) {
    emit({ type: "plan", stages: ["write", "save"] });
    emit({ type: "stage", stage: "write" });
    const guide = await writeGuide(app, actions, audience, overview.claims, settled, budget, overview.checkedAt);
    return { guide, overview: null };
  }

  emit({ type: "plan", stages: ["research", "verify", "write", "save"] });
  const focus: Focus = { actions, audience };
  const start = await deepStart(app, focus, overview.accessType, budget);
  const found = await gather(app, start, { focus, known: overview.claims }, budget, emit);
  const claims = [...overview.claims, ...found].slice(0, 120);
  emit({ type: "stage", stage: "write" });
  const guide = await writeGuide(app, actions, audience, claims, null, budget);
  const [only] = actions;
  // One answer for several actions cannot say which of them it settles.
  if (guide.verdict === "unknown" || !only || actions.length > 1) return { guide, overview: null };

  // The deeper look settled it, so the overview must stop saying Unknown.
  const cell = { verdict: guide.verdict, why: guide.verdictSentence.slice(0, 220), claimIds: guide.verdictClaimIds };
  const updated = overview.actions.map((a) => (a.id === only.id ? { ...a, verdicts: { ...a.verdicts, [audience]: cell } } : a));
  return { guide, overview: { ...overview, actions: updated, claims } };
}
