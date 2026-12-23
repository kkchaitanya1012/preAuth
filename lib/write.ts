import "server-only";
import type { Budget } from "./budget";
import { env } from "./env";
import { structured, untrusted } from "./llm";
import { guideWritePrompt, overviewWritePrompt } from "./prompts";
import { applyOverviewRules, applyRules } from "./rules";
import {
  draftSchema, guideSchema, overviewDraftSchema, overviewSchema,
  type App, type AppAction, type Audience, type Cell, type Claim, type Draft, type Guide, type Overview, type OverviewDraft,
} from "./schema";
import { actionIds, guideSlug, overviewSlug } from "./slug";

const today = () => new Date().toISOString().slice(0, 10);
const anyConfirmed = (claims: Claim[]) => claims.some((c) => c.label === "sourced" || c.label === "tested");

export async function writeOverview(app: App, claims: Claim[], budget: Budget): Promise<Overview> {
  const draft = anyConfirmed(claims)
    ? await structured({
        model: env.writeModel(),
        messages: [
          { role: "system", content: overviewWritePrompt(app) },
          { role: "user", content: untrusted("labelled claims", JSON.stringify(claims)) },
        ],
        name: "submit_overview",
        description: "Return the finished overview",
        schema: overviewDraftSchema,
        maxTokens: 16_000,
        signal: budget.signal,
        budget,
      })
    : unknownOverview();
  const ruled = applyOverviewRules(draft, claims);
  const ids = actionIds(ruled.actions.map((a) => a.name));
  return overviewSchema.parse({
    ...ruled,
    actions: ruled.actions.map((a, i) => ({ ...a, id: ids[i] })),
    version: 2,
    kind: "overview",
    slug: overviewSlug(app.domain),
    app,
    reviewed: false,
    checkedAt: today(),
    claims,
  });
}

/** `settled` is the overview's verdict. When given, the guide cannot contradict it. */
export async function writeGuide(
  app: App,
  actions: AppAction[],
  audience: Audience,
  claims: Claim[],
  settled: Cell | null,
  budget: Budget,
  checkedAt = today(),
): Promise<Guide> {
  const draft = anyConfirmed(claims)
    ? await structured({
        model: env.writeModel(),
        messages: [
          { role: "system", content: guideWritePrompt(app, { actions, audience }, settled) },
          { role: "user", content: untrusted("labelled claims", JSON.stringify(claims)) },
        ],
        name: "submit_guide",
        description: "Return the finished guide",
        schema: draftSchema,
        maxTokens: 16_000,
        signal: budget.signal,
        budget,
      })
    : unknownDraft(app);
  const fixed = settled ? { ...draft, verdict: settled.verdict, verdictClaimIds: settled.claimIds } : draft;
  const ruled = applyRules(fixed, claims);
  return guideSchema.parse({
    ...ruled,
    version: 2,
    kind: "guide",
    slug: guideSlug(app.domain, actions.map((a) => a.id), audience),
    app,
    actions: actions.map((a) => {
      const own = a.verdicts[audience].verdict;
      // With no settled action, one answer was researched for the whole set.
      return { id: a.id, name: a.name, verdict: settled ? own : ruled.verdict };
    }),
    audience,
    reviewed: false,
    checkedAt,
    claims,
  });
}

const open = (...texts: string[]) => texts.map((text) => ({ text, claimIds: [] }));

/** With nothing confirmed there is nothing to write, so no model is asked. */
const unknownOverview = (): OverviewDraft => ({
  summary: "Nothing confirmed.",
  summaryClaimIds: [],
  accessType: "unknown",
  readyRoute: null,
  ownApp: null,
  mcp: null,
  actions: [],
  unsettled: open("What an agent can do in this app", "How a client is registered", "Who may connect, and whether a review is required"),
});

export function unknownDraft(app: App): Draft {
  return {
    verdict: "unknown",
    verdictSentence: `We found nothing on ${app.name}'s own pages that settles this.`,
    verdictClaimIds: [],
    accessType: "unknown",
    readyRoute: null,
    ownApp: null,
    mcp: null,
    gates: { build: null, share: null, scale: null },
    before: [],
    scopes: [],
    steps: [],
    usersSee: null,
    blocked: null,
    unsettled: open("How a client is registered", "Who may connect and what they need", "Whether a review is required"),
  };
}
